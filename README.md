# Santa Flies Into My Room · 圣诞老人飞进房间

A lightweight, bright, zero-runtime-dependency **360° Web AR** holiday experience built with pure WebGL, Vite, and the Web Audio API.  
Turn around your room to spot Santa flying on his reindeer sleigh, tap him to drop a glowing 3D gift box, unwrap confetti & collectible keepsakes, and hide custom treasure clues for kids!

一款轻盈明亮、零运行时依赖的 **360° Web AR** 圣诞互动 H5。  
转动手机在房间里寻找乘驯鹿雪橇飞来的圣诞老人，点他空投发光 3D 礼盒、拆开彩带惊喜与可收集图鉴，还可以为孩子藏入专属寻宝线索！

**Live Demo / 在线体验**: [https://santa-claus-room.vercel.app](https://santa-claus-room.vercel.app)

---

## Highlights / 项目亮点

- **Zero-dependency Pure WebGL / 零依赖纯 WebGL**: Transparent AR canvas (`alpha: true`) layered over the live rear camera, falling back gracefully to a bright warm daylight gradient on desktop or without camera permission.
- **360° Gyro Hide-and-Seek / 360° 陀螺仪寻人**: Compatible with iOS 13+ `DeviceOrientationEvent.requestPermission()` and Android sensors, with horizon lock and anti-collision bubble so Santa smoothly glides around the room.
- **Custom 3D Model Support / 真实 3D 模型加载**: Loads `public/models/santa_sleigh.glb` cleanly (with automatic centering, bounding-sphere hit tolerance, and a built-in procedural fallback sleigh).
- **Lively Flight & Synthesized Audio / 灵动飞行与纯代码音效**: Wave bobbing, banking turns, continuous golden stardust trail, Q-elastic tap bounce, and Web Audio API reindeer bells, sparkles, and confetti pops (no external MP3s).
- **6 Collectible Gifts & Gift Bag / 6 款可识别礼物图鉴与收藏夹**: Six distinct 3D gift box colorways and custom SVG icons (`Common` / `Rare` / `Secret` golden key ~12% drop rate with double burst), first-3 anti-duplicate pity draw, and `localStorage` persistence.
- **Parent Treasure Clues & Bilingual UI / 家长藏宝线索与中英双语**: Generate shareable `?clue=` links right in the app, switch instantaneously between English and Chinese via `EN / 中`, and snap composite holiday photos.

---

## URL Parameters / 玩法参数说明

| Parameter | Example | Description |
| --- | --- | --- |
| `?lang=en\|zh` | `https://santa-claus-room.vercel.app/?lang=en` | Forces English (`en`) or Chinese (`zh`). Detection priority: `?lang=` > saved `localStorage` preference > `navigator.language` (`zh*` uses Chinese, others default to English). |
| `?clue=...` | `https://santa-claus-room.vercel.app/?clue=Check+behind+the+sofa!` | Reveals a highlighted treasure clue when the first gift box is unwrapped, and pins it inside **My Santa Gift Bag / 我的圣诞礼物袋** so kids can revisit it anytime. |

You can combine both parameters—for example:

```text
https://santa-claus-room.vercel.app/?lang=zh&clue=%E7%9C%9F%E7%A4%BC%E7%89%A9%E8%97%8F%E5%9C%A8%E6%B2%99%E5%8F%91%E9%9D%A0%E5%9E%AB%E5%90%8E%E9%9D%A2%E5%93%A6
```

Or tap **Parent Clue / 家长藏宝** in the top-right corner to generate and copy a shareable link automatically.

---

## Local Development / 本地启动

Mobile browsers require HTTPS for camera and gyroscope access. `npm run dev` starts Vite over HTTPS (`@vitejs/plugin-basic-ssl`) and prints a LAN QR code in the terminal.

手机浏览器调用摄像头和陀螺仪强制要求 HTTPS，`npm run dev` 会自动启动自签名 HTTPS 服务并在终端打印局域网二维码。

```bash
npm install
npm run dev
```

| Command | Description |
| --- | --- |
| `npm run dev` | Start HTTPS dev server (`--host`, port `5175`) with terminal QR code |
| `npm run dev:http` | Start HTTP dev server for desktop debugging only (port `5176`) |
| `npm run build` | Build production static bundle into `dist/` |
| `npm run preview` | Preview production build over HTTPS (port `4175`) |

> Tip: On first visit to the local self-signed HTTPS URL, choose **Show Details → Visit Website** (iOS Safari) or **Advanced → Proceed** (Android Chrome). Inside WeChat's built-in browser, a subtle tip guides users to open the page in the system browser.

---

## Custom GLB Model / 替换 3D 模型

Place any standard glTF 2.0 binary file at:

```text
public/models/santa_sleigh.glb
```

The loader normalizes its size, centers it, aligns its longest horizontal axis forward (`+X`), and computes a forgiving bounding sphere for kids to tap. If the file is missing, a procedural red-and-gold sleigh is used automatically.

---

## License / 开源协议

[MIT](./LICENSE)
