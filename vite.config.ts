import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function otaManifestPlugin(): Plugin {
  return {
    name: 'feed-ota-manifest',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(distDir)) return;

      const pkgPath = path.resolve(process.cwd(), 'package.json');
      let version = '1.0.0';
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
        if (pkg.version) version = pkg.version;
      } catch {
        // default version
      }

      const files: { path: string; size: number; sha256: string }[] = [];
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else if (entry.isFile()) {
            const rel = path.relative(distDir, full).replace(/\\/g, '/');
            if (rel === 'ota-manifest.json' || rel === 'android-version.json') continue;
            const buf = fs.readFileSync(full);
            const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
            files.push({ path: rel, size: buf.length, sha256 });
          }
        }
      };

      walk(distDir);
      files.sort((a, b) => a.path.localeCompare(b.path));
      const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
      const bundleHash = crypto
        .createHash('sha256')
        .update(files.map((f) => `${f.path}:${f.sha256}`).join('\n'))
        .digest('hex')
        .slice(0, 16);

      const manifest = {
        version,
        bundleHash,
        builtAtMs: Date.now(),
        totalBytes,
        fileCount: files.length,
        files,
      };
      fs.writeFileSync(path.join(distDir, 'ota-manifest.json'), JSON.stringify(manifest, null, 2));
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), otaManifestPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase')) return 'vendor-firebase';
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/qrcode') || id.includes('node_modules/jsqr')) {
            return 'vendor-qr';
          }
          return undefined;
        },
      },
    },
  },
});
