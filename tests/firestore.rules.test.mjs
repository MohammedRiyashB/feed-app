import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const projectId = 'demo-feed-rules';
const firestoreRules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: firestoreRules,
    },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

function dbFor(uid) {
  return testEnv.authenticatedContext(uid).firestore();
}

async function seed(callback) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await callback(context.firestore());
  });
}

function spaceData() {
  return {
    id: 'space-1',
    title: 'Rules test room',
    topic: 'Testing',
    description: '',
    hostId: 'host',
    hostUsername: 'host',
    hostName: 'Host',
    hostAvatar: '',
    hostVerified: false,
    status: 'live',
    isRecording: false,
    allowRecording: true,
    allowAnonymous: true,
    scheduledForMs: 0,
    createdAtMs: 1_700_000_000_000,
    updatedAtMs: 1_700_000_000_000,
    listenersCount: 1,
    reminderIds: [],
    gradient: 'linear-gradient(135deg, #6157ff, #a855f7)',
  };
}

function participantData(uid, role = 'listener') {
  return {
    userId: uid,
    username: uid,
    fullName: uid,
    avatar: '',
    verified: false,
    role,
    muted: role !== 'host',
    handRaised: false,
    anonymous: false,
    joinedAtMs: 1_700_000_000_000,
  };
}

function validNote(ownerId = 'note-owner', audience = 'friends') {
  const now = Date.now();
  return {
    userId: ownerId,
    username: ownerId.replace(/[^a-z0-9._]/g, '_'),
    avatar: 'https://example.com/avatar.jpg',
    text: 'hello',
    bubbleThemeId: 'obsidian',
    audience,
    reactions: {},
    createdAtMs: now,
    updatedAtMs: now,
    expiresAtMs: now + 86_400_000,
  };
}

test('the RIYASH PAY payment request is still readable by document ID', async () => {
  await seed(async (db) => {
    await setDoc(doc(db, 'paymentRequests', 'payment-1'), {
      createdBy: 'tOp2Sl2YfjcLsCpmP07UsrLz4BC3',
      status: 'pending',
      amount: 100,
      upiId: 'mohdriyash10-3@okhdfcbank',
    });
  });

  const unauthenticatedDb = testEnv.unauthenticatedContext().firestore();
  const snapshot = await assertSucceeds(getDoc(doc(unauthenticatedDb, 'paymentRequests', 'payment-1')));
  assert.equal(snapshot.data()?.status, 'pending');
});

test('comments cannot be created for a missing post', async () => {
  const db = dbFor('commenter');
  await assertFails(
    setDoc(doc(db, 'comments', 'orphan-comment'), {
      postId: 'missing-post',
      authorId: 'commenter',
      authorUsername: 'commenter',
      text: 'orphan',
      createdAtMs: Date.now(),
    }),
  );
});

test('comments are allowed only on existing public posts with comments enabled', async () => {
  await seed(async (db) => {
    await setDoc(doc(db, 'posts', 'open-post'), {
      authorId: 'author',
      isPublic: true,
      commentsDisabled: false,
    });
    await setDoc(doc(db, 'posts', 'closed-post'), {
      authorId: 'author',
      isPublic: true,
      commentsDisabled: true,
    });
  });

  const db = dbFor('commenter');
  await assertSucceeds(
    setDoc(doc(db, 'comments', 'valid-comment'), {
      postId: 'open-post',
      authorId: 'commenter',
      authorUsername: 'commenter',
      text: 'valid reply',
      createdAtMs: Date.now(),
    }),
  );
  await assertFails(
    setDoc(doc(db, 'comments', 'disabled-comment'), {
      postId: 'closed-post',
      authorId: 'commenter',
      authorUsername: 'commenter',
      text: 'not allowed',
      createdAtMs: Date.now(),
    }),
  );
});

test('community membership can only be changed by the joining/leaving user', async () => {
  await seed(async (db) => {
    await setDoc(doc(db, 'communities', 'tech'), {
      name: 'Tech',
      description: 'Technology conversations',
      accent: '#6366f1',
      bannerGradient: 'linear-gradient(135deg, #4338ca, #7c3aed)',
      creatorId: 'creator',
      memberIds: ['creator'],
      createdAtMs: 1_700_000_000_000,
    });
  });

  const creatorDb = dbFor('creator');
  await assertFails(
    updateDoc(doc(creatorDb, 'communities', 'tech'), {
      memberIds: ['creator', 'victim'],
    }),
  );

  const memberDb = dbFor('new-member');
  await assertSucceeds(
    updateDoc(doc(memberDb, 'communities', 'tech'), {
      memberIds: ['creator', 'new-member'],
    }),
  );
  await assertFails(
    updateDoc(doc(memberDb, 'communities', 'tech'), {
      memberIds: ['creator', 'new-member', 'victim'],
    }),
  );
});

test('a listener cannot forge Space attendance counts or self-promote', async () => {
  await seed(async (db) => {
    await setDoc(doc(db, 'spaces', 'space-1'), spaceData());
    await setDoc(
      doc(db, 'spaces', 'space-1', 'participants', 'host'),
      participantData('host', 'host'),
    );
  });

  const listenerDb = dbFor('listener');
  const spaceRef = doc(listenerDb, 'spaces', 'space-1');
  const participantRef = doc(listenerDb, 'spaces', 'space-1', 'participants', 'listener');

  await assertFails(updateDoc(spaceRef, { listenersCount: 999 }));
  await assertFails(setDoc(participantRef, participantData('listener')));
});

test('joining a Space commits its participant record and listener count atomically', async () => {
  await seed(async (db) => {
    await setDoc(doc(db, 'spaces', 'space-1'), spaceData());
    await setDoc(
      doc(db, 'spaces', 'space-1', 'participants', 'host'),
      participantData('host', 'host'),
    );
  });

  const listenerDb = dbFor('listener');
  const spaceRef = doc(listenerDb, 'spaces', 'space-1');
  const participantRef = doc(listenerDb, 'spaces', 'space-1', 'participants', 'listener');

  await assertSucceeds(
    runTransaction(listenerDb, async (transaction) => {
      const [spaceSnapshot, participantSnapshot] = await Promise.all([
        transaction.get(spaceRef),
        transaction.get(participantRef),
      ]);
      assert.equal(spaceSnapshot.exists(), true);
      assert.equal(participantSnapshot.exists(), false);
      transaction.set(participantRef, participantData('listener'));
      transaction.update(spaceRef, {
        listenersCount: spaceSnapshot.data().listenersCount + 1,
        updatedAtMs: Date.now(),
      });
    }),
  );

  await assertSucceeds(updateDoc(participantRef, { handRaised: true }));
  await assertFails(updateDoc(participantRef, { role: 'speaker' }));

  const hostDb = dbFor('host');
  await assertSucceeds(
    updateDoc(doc(hostDb, 'spaces', 'space-1', 'participants', 'listener'), {
      role: 'speaker',
      muted: false,
      handRaised: false,
    }),
  );
});

test('note reactions are restricted to one authorized user key', async () => {
  await seed(async (db) => {
    await setDoc(doc(db, 'notes', 'note-owner'), validNote());
  });

  const actorDb = dbFor('stranger');
  const noteRef = doc(actorDb, 'notes', 'note-owner');
  await assertFails(updateDoc(noteRef, { reactions: { stranger: '🔥' } }));

  await seed(async (db) => {
    await setDoc(doc(db, 'follows', 'stranger_note-owner'), {
      followerId: 'stranger',
      targetId: 'note-owner',
      createdAtMs: 1_700_000_000_000,
    });
    await setDoc(doc(db, 'follows', 'note-owner_stranger'), {
      followerId: 'note-owner',
      targetId: 'stranger',
      createdAtMs: 1_700_000_000_000,
    });
  });

  await assertSucceeds(updateDoc(noteRef, { reactions: { stranger: '🔥' } }));
  await assertFails(
    updateDoc(noteRef, {
      reactions: { stranger: '🔥', attackerAddedForSomeoneElse: '💥' },
    }),
  );
});

test('close-friend edges are owner-controlled', async () => {
  const ownerDb = dbFor('owner');
  await assertSucceeds(
    setDoc(doc(ownerDb, 'closeFriends', 'owner_friend'), {
      ownerId: 'owner',
      friendId: 'friend',
      createdAtMs: Date.now(),
    }),
  );

  const attackerDb = dbFor('attacker');
  await assertFails(
    setDoc(doc(attackerDb, 'closeFriends', 'owner_victim'), {
      ownerId: 'owner',
      friendId: 'victim',
      createdAtMs: Date.now(),
    }),
  );
});


test('group read receipts can only append the requesting member', async () => {
  await seed(async (db) => {
    await setDoc(doc(db, 'groups', 'group-1'), {
      name: 'Test group',
      adminId: 'sender',
      memberIds: ['sender', 'reader'],
      createdByLink: false,
      createdAtMs: 1_700_000_000_000,
      updatedAtMs: 1_700_000_000_000,
    });
    await setDoc(doc(db, 'groups', 'group-1', 'messages', 'message-1'), {
      senderId: 'sender',
      text: 'hello',
      seenByIds: ['sender'],
      createdAtMs: 1_700_000_000_000,
    });
  });

  const readerDb = dbFor('reader');
  const messageRef = doc(readerDb, 'groups', 'group-1', 'messages', 'message-1');
  await assertSucceeds(updateDoc(messageRef, { seenByIds: ['sender', 'reader'] }));
  await assertFails(
    updateDoc(messageRef, { seenByIds: ['sender', 'reader', 'someone-else'] }),
  );
});


test('note owners can renew a note without overwriting its reaction map', async () => {
  await seed(async (db) => {
    await setDoc(doc(db, 'notes', 'note-owner'), {
      ...validNote(),
      reactions: { friend: '❤️' },
    });
  });

  const ownerDb = dbFor('note-owner');
  const noteRef = doc(ownerDb, 'notes', 'note-owner');
  const renewedAt = Date.now() + 1000;
  await assertSucceeds(
    updateDoc(noteRef, {
      text: 'renewed note',
      createdAtMs: renewedAt,
      updatedAtMs: renewedAt,
      expiresAtMs: renewedAt + 86_400_000,
    }),
  );
  const snapshot = await assertSucceeds(getDoc(noteRef));
  assert.deepEqual(snapshot.data()?.reactions, { friend: '❤️' });
});


test('likes and story views must reference existing public content', async () => {
  const db = dbFor('engager');

  await assertFails(
    setDoc(doc(db, 'likes', 'missing-post_engager'), {
      postId: 'missing-post',
      ownerId: 'engager',
      createdAtMs: Date.now(),
    }),
  );
  await assertFails(
    setDoc(doc(db, 'storyViews', 'missing-story_engager'), {
      storyId: 'missing-story',
      ownerId: 'engager',
      createdAtMs: Date.now(),
    }),
  );

  await seed(async (adminDb) => {
    await setDoc(doc(adminDb, 'posts', 'public-post'), {
      authorId: 'author',
      isPublic: true,
    });
    await setDoc(doc(adminDb, 'stories', 'public-story'), {
      authorId: 'author',
      isPublic: true,
    });
    await setDoc(doc(adminDb, 'users', 'target-user'), {
      uid: 'target-user',
    });
  });

  await assertSucceeds(
    setDoc(doc(db, 'likes', 'public-post_engager'), {
      postId: 'public-post',
      ownerId: 'engager',
      createdAtMs: Date.now(),
    }),
  );
  await assertSucceeds(
    setDoc(doc(db, 'storyViews', 'public-story_engager'), {
      storyId: 'public-story',
      ownerId: 'engager',
      createdAtMs: Date.now(),
    }),
  );
  await assertFails(
    setDoc(doc(db, 'follows', 'engager_missing-user'), {
      followerId: 'engager',
      targetId: 'missing-user',
      createdAtMs: Date.now(),
    }),
  );
  await assertSucceeds(
    setDoc(doc(db, 'follows', 'engager_target-user'), {
      followerId: 'engager',
      targetId: 'target-user',
      createdAtMs: Date.now(),
    }),
  );
});
