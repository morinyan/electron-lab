# 设备、OAuth 同步与插件

这些是常见桌面产品的完整链路，需要系统能力之外的业务协议、硬件或服务端。原课堂演示媒体权限、桌面源和安全 IPC；这里提供进一步接入路线，不把未配置设备/账号/插件服务宣称为已测试。

## WebRTC 与设备

WebRTC 包含媒体采集、信令、ICE、STUN/TURN、传输与结束。Electron 提供 Chromium API 和权限入口，不提供账号、会议房间或 TURN 服务。媒体采集需要用户手势、系统/会话授权，停止后释放所有 tracks 与 peer connections。

USB/HID、BLE 和 Serial 需要真实设备、驱动与会话权限。Electron 的 select-usb-device、select-hid-device、select-bluetooth-device、select-serial-port 让主进程接管选择，不应该默认选择第一项。按来源和业务限制 vendor/product/service UUID，提供撤销与取消。

1. 定义设备或媒体功能与消息 schema。
2. 校验请求 frame/来源和用户授权。
3. 展示设备来源供用户选择，不自动授予全部硬件。
4. 连接后限制消息大小、速度与背压。
5. 处理拔出、休眠、断网、重连与缓冲丢弃。
6. 结束关闭 reader/writer、设备连接、tracks 和 peer connection。
7. 在目标系统、硬件和 NAT 网络实际验证。

官方：[Electron 设备](https://www.electronjs.org/docs/latest/tutorial/devices)、[WebRTC](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)、[Serial](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API)。

## OAuth PKCE

桌面应用是 public client，不应把长期 client secret 编译进客户端。优先系统浏览器授权，使用 PKCE 与一次性 state。协议或合规 loopback 回调必须注册、验证、限制长度并防重放。主进程只向可信 token endpoint 交换，refresh token 存在可用安全后端中。

1. 配置服务端 OAuth 应用和允许回调。
2. 生成随机 verifier，计算 challenge 与一次性 state。
3. 主进程验证授权 URL，交系统浏览器。
4. 回调校验协议/host/path/state，消费后立即清理。
5. 与可信 endpoint 交换 code，检查错误/过期。
6. 注销撤销和清理 token、会话、Push 绑定和后台任务。
7. 测试用户取消、服务不可达、回调重放和无安全存储。

官方：[RFC 8252](https://www.rfc-editor.org/rfc/rfc8252)、[RFC 7636](https://www.rfc-editor.org/rfc/rfc7636)、[safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage)。

## 离线同步

本地笔记已使用 notes.upsert/delete 的按 ID 主进程事务，避免两个窗口改不同笔记时整数组覆盖。同步服务应继承这种粒度，再增加版本、幂等、outbox 和删除 tombstone。不要直接把整个本地数组覆盖云端。

本地数据与 outbox 同事务，任务包含 requestId、entityId、baseVersion、operation 和 payload。服务端验证身份、权限和幂等 key，返回新版本/cursor。客户端推进 cursor，冲突保留草稿并提供合并；删除保持 tombstone 直到所有必要端确认。

测试离线双端编辑、重试重复、删除后旧更新、用户注销、服务器迁移和网络切换。客户端自动更新不等于数据 schema/同步协议自动兼容，服务端需要支持旧客户端。

## 插件体系

声明式插件最容易控制：允许受限模板、格式和流程，而不是 eval 任意代码。native/Node 插件属于强信任执行，隔离进程只能降低故障影响，不能自动成为恶意代码沙箱。

manifest 声明 id、version、entry、平台、权限和兼容版本。安装验证来源、完整性与允许目录；按插件 ID 签发有限能力，不开放任意文件、URL 或命令。执行限制输入/输出、并发和时间，异常影响单个任务。

卸载必须关闭订阅、定时器、窗口、子进程、设备连接与令牌。升级检查 schema 和权限变化，新增能力需用户明确选择。Chrome extension 属于另一套 API 与支持范围，使用 session.extensions，不等于完整 Chrome。

官方：[Extensions API](https://www.electronjs.org/docs/latest/api/extensions)、[Session](https://www.electronjs.org/docs/latest/api/session)、[Electron 安全](https://www.electronjs.org/docs/latest/tutorial/security)。
