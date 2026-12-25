import os from 'node:os';
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import qrcode from 'qrcode-terminal';

function getPreferredLanIps() {
  const interfaces = os.networkInterfaces();
  const preferred = [];
  const secondary = [];
  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    const isVirtual = /docker|wsl|hyper-v|vethernet|vmware|virtualbox|vbox|loopback/i.test(name);
    for (const info of list) {
      if (!info || info.internal || info.family !== 'IPv4') continue;
      const ip = info.address;
      if (isVirtual || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)) {
        secondary.push({ name, ip });
      } else if (/^(192\.168\.|10\.)/.test(ip)) {
        preferred.push({ name, ip });
      } else {
        secondary.push({ name, ip });
      }
    }
  }
  return preferred.length > 0 ? preferred : secondary;
}

function lanQrPlugin(useSsl) {
  return {
    name: 'ar-santa-lan-qr',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        const addr = server.httpServer.address();
        if (!addr || typeof addr === 'string') return;
        const port = addr.port;
        const proto = useSsl ? 'https' : 'http';
        const ips = getPreferredLanIps();
        if (!ips.length) {
          console.log('\n[圣诞老人飞进房间] 未检测到可用的局域网 IPv4 地址，请检查 Wi-Fi 连接。\n');
          return;
        }
        const primaryUrl = `${proto}://${ips[0].ip}:${port}/`;
        console.log('\n============= 圣诞老人飞进房间 · 手机扫码访问 =============');
        console.log(`推荐局域网地址: ${primaryUrl}  (${ips[0].name})`);
        if (ips.length > 1) {
          console.log('其他可用地址:');
          for (let i = 1; i < ips.length; i++) {
            console.log(`  - ${proto}://${ips[i].ip}:${port}/  (${ips[i].name})`);
          }
        }
        if (useSsl) {
          console.log('提示: 首次打开自签名 HTTPS 页面时，请点击「高级 / 继续前往」信任证书。');
        }
        console.log('');
        qrcode.generate(primaryUrl, { small: true });
        console.log('==========================================================\n');
      });
    },
  };
}

const useSsl = process.env.VITE_NO_SSL !== '1';

export default defineConfig({
  plugins: [...(useSsl ? [basicSsl()] : []), lanQrPlugin(useSsl)],
  server: {
    host: '0.0.0.0',
    port: useSsl ? 5175 : 5176,
    https: useSsl,
    strictPort: false,
  },
  preview: {
    host: '0.0.0.0',
    port: 4175,
    https: useSsl,
  },
});
