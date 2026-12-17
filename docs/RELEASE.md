# 发布与更新入口

完整步骤见 [运行、打包与发布验证](OPERATIONS.md)。这份入口把应用内的发布说明连接到真实工程命令。

```sh
npm run check
npm run build
npm run pack
npm run dist
ELECTRON_LAB_UPDATE_URL=https://updates.your-domain.example/stable/ npm run dist:release
npm run update:server
```

`check` 验证类型和核心测试；`build` 编译主进程、preload 和页面；`pack` / `dist` 创建教学包。默认 mac.identity:null 不使用私人开发证书，Fuses 修改后的 ad hoc 重签只供本机启动。`dist:release` 使用独立配置、显式 Developer ID 身份与环境 URL 生成更新元数据，保持 --publish never。`update:server` 只服务 release/ 下的产物，绑定 127.0.0.1:8848。构建不等于签名、公证或三平台验证。

正式发布先确定稳定 appId 和签名身份，再在对应操作系统 CI 构建和签名。上传新版本安装文件及校验元数据后，再发布 latest*.yml。已安装旧版本填写可信 HTTPS feed，通过真实检查、明确下载和明确安装完成升级，最后验证版本和本地数据。

macOS 真实更新需要签名安装版；Windows 使用匹配身份的 NSIS 安装包；Linux AppImage 更新需要从真实 AppImage 启动，deb 使用包管理链路。教学 simulation 不下载、不安装，也不能作为真实升级成功的证据。

证书、私钥、公证凭据、APNs 和模型服务密钥由 CI secrets 或服务端保管。未配置身份、授权或设备的课程会说明外部条件，不能绕过它们获得可发布结果。
