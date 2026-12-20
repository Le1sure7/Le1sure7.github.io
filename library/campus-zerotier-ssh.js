posts.push({
  id: 'campus-zerotier-ssh',
  title: '校园网局域网 和 ZeroTier 通过 SSH密钥 实现远程连接',
  category: '技术',
  tags: ['SSH', 'ZeroTier', '校园网', 'VS Code'],
  date: '2026-12-20',
  summary: '在校内用局域网 IP 直连，离校后切换到 ZeroTier。记录用 Surface 通过 SSH 连接台式机、设置 Windows 防火墙和配置 VS Code Remote - SSH 的过程。',
  markdown: `
由于最近UU远程开始陆续收费了，不想交钱，并且只是使用vscode之类的远程跑一下代码，并不需要屏幕共享，虽说UU能远程连接终端，但是操作起来很麻烦。
校园网把内网穿透功能ban掉了，很多主流软件（如Tailscale）用不了。
刚好之前尝试过使用ssh，于是我试图通过ssh作密钥远程连接。
最终解决方案是：
- 在校园网内，使用内网ip直连。
- 在校园网环境外，使用ZeroTier广播的ip连接。（速度慢）

本文中 **主机$A$** 指被连接设备，**主机$B$** 指发起连接的设备。

# 内网直连

- 以下操作未写明环境时都是在非管理员权限下PowerShell中运行即可，使用的都为ipv4。默认使用ssh默认端口22，可以通过ssh配置文件修改。


我们要注意以下事项：
- windows防火墙开启权限后，默认只放行ip位于同一网段的连接，所以如果ip不处于同一网段（ **IP & 子网掩码** 结果是否相同，如子网掩码是 $255.255.0.0$ 时，$A.B.X.X$ 都处于同一网段），我们需要手动放行该ip网段。

## 配置准备

先对 $A$ & $B$ 使用：
\`\`\`powershell
ipconfig
\`\`\`
查询两台设备内网ipv4地址。

### 主机 $A$

#### 1. 检查 SSH 服务启动情况：
 \`\`\`powershell
Get-Service sshd
 \`\`\`
 若 SSH服务 未启动，在管理员权限中使用：
 \`\`\`powershell
Start-Service sshd
Set-Service sshd -StartupType Automatic
 \`\`\`
 
#### 2. 查询登录名：
 \`\`\`powershell
 whoami
 \`\`\`
 
#### 3. 检查防火墙规则：
\`\`\`powershell
Get-NetFirewallRule -DisplayName "用户名"
\`\`\`
查看允许访问的 IP 范围：
\`\`\`powershell
Get-NetFirewallRule -DisplayName "用户名" |
Get-NetFirewallAddressFilter
\`\`\`

### 主机 $B$

#### 1. 检查 SSH 客户端
\`\`\`
ssh -V
\`\`\`

正常情况下会输出 OpenSSH 的版本信息。

也可以检查安装状态：
\`\`\`powershell
Get-WindowsCapability -Online -Name OpenSSH.Client*
\`\`\`

如果未安装，以管理员权限执行：
\`\`\`powershell
Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0
\`\`\`

### 2. 检查 SSH 密钥
\`\`\`
Get-ChildItem "$HOME\\.ssh"
\`\`\`
- 若SSH密钥未存放在默认位置，$\\$HOME$ 改为**实际存放地址**。

#### 3. ping主机 $A$
\`\`\`powershell
ping IpA
\`\`\`

#### 4. 测试 SSH 端口
\`\`\`powershell
Test-NetConnection IpA -Port 22
\`\`\`

出现以下结果说明端口可达：
\`\`\`powershell
TcpTestSucceeded : True
\`\`\`
- 超时没关系，可能是网段未放行，后续处理后可以再测试。

#### 5. 查看实际路由
\`\`\`powershell
Find-NetRoute -RemoteIPAddress IPA
\`\`\`

#### 6. 查看完整路由表：
\`\`\`powershell
route print -4
\`\`\`

#### 7. SSH 直连
\`\`\`powershell
ssh 用户名@IPA
\`\`\`
指定私钥连接：
\`\`\`powershell
ssh -i "$HOME\\.ssh\\id_ed25519" 用户名@10.15.67.89
\`\`\`

### 主机$A$ 防火墙放行

记
- IPA as $A_1 . A_2 . A_3 . A_4$，
- IPB as $B_1.B_2.B_3.B_4$

-  端口默认22

在 **A 端（台式机）以管理员身份打开 PowerShell**，执行以下指令。

#### 1. 新建防火墙规则，放行指定网段
\`\`\`powershell
New-NetFirewallRule \`
	-DisplayName "用户名" \`
	-Direction Inbound \`
	-Protocol TCP \`
	-LocalPort 22 \`
	-RemoteAddress B₁.0.0.0/8 \`
	-Action Allow \`
	-Profile Any
\`\`\`

#### 2. 修改已有规则

若 **主机A** 已经存在这条规则，可以直接修改：
\`\`\`powershell
Set-NetFirewallRule \`
	-DisplayName "用户名" \`
    -RemoteAddress B₁.0.0.0/8
\`\`\`

### 3. 不同放行范围

| RemoteAddress   | 允许访问的 IP   |
| --------------- | ---------- |
| \`10.0.0.0/8\`    | 10.x.x.x   |
| \`10.12.0.0/16\`  | 10.12.x.x  |
| \`10.12.34.0/24\` | 10.12.34.x |
| \`10.12.34.56\`   | 仅指定设备地址    |
|                 |            |

同时放行多个网段：
\`\`\`powershell
Set-NetFirewallRule \`
    -DisplayName "用户名" \`
    -RemoteAddress "B₁.X.0.0/16","B₁.X.0.0/16"
\`\`\`
- \`/16\`表示保留二进制前$16$位

### 4. 检查放行情况
\`\`\`powershell
Get-NetFirewallRule -DisplayName "用户名" |
    Get-NetFirewallAddressFilter
\`\`\`

### 5. 删除规则
\`\`\`powershell
Remove-NetFirewallRule -DisplayName "用户名"
\`\`\`

**注意：** 使用的 \`10.0.0.0/8\` 放行范围已经较大，所有能路由到台式机的 10.x.x.x 地址都可以尝试连接 SSH。建议根据实际使用范围缩小放行范围，并使用公钥认证。 [微软防火墙命令文档](https://learn.microsoft.com/en-us/powershell/module/netsecurity/set-netfirewallrule)

## 配置 VS Code Remote-SSH（主机$B$)

扩展中，下载 **Remote - SSH**
![[media/attachments/Pasted image 20261220130511.png|700]]
- 其他插件根据自行需求下载

### 法一（配置文件）


#### 打开 SSH 配置文件：
\`\`\`powershell
notepad "$HOME\\.ssh\\config"
\`\`\`

#### 添加以下内容：
\`\`\`powershell
Host Desktop-LAN
    HostName IPB
    User 用户名
    Port 22
    IdentityFile ~/.ssh/公钥id
\`\`\`

保存后即可使用：
\`\`\`powershell
ssh Desktop-LAN
\`\`\`

#### VS Code 中按 \`Ctrl + Shift + P\`，选择：
\`\`\`
Remote-SSH: Connect to Host...
→ Desktop-LAN
\`\`\`

### AIGC | 法二（客户端）

#### 添加 SSH 远程 主机A

按下 \`Ctrl + Shift + P\` 打开命令面板，搜索并选择：
\`\`\`
Remote-SSH: Add New SSH Host...
\`\`\`

输入 SSH 连接命令：
\`\`\`
ssh 用户名@远程主机IP
\`\`\`

例如：
\`\`\`
ssh username@IPA
\`\`\`

随后选择 SSH 配置文件的保存位置，一般选择当前用户目录下的：
\`\`\`
C:\\Users\\用户名\\.ssh\\config
\`\`\`

#### 编辑 SSH 配置文件

再次按下 \`Ctrl + Shift + P\`，选择：
\`\`\`
Remote-SSH: Open SSH Configuration File...
\`\`\`

打开刚刚保存的 \`config\` 文件。

为了方便在局域网和外网环境切换，可以分别配置两种连接方式。
\`\`\`config
# 校园网内网直连
Host Desktop-LAN
    HostName IPA
    User username
    Port 22
    IdentityFile ~/.ssh/公钥id

# ZeroTier 虚拟局域网连接
Host Desktop-ZeroTier
    HostName IPA_ZeroTier
    User username
    Port 22
    IdentityFile ~/.ssh/公钥id
\`\`\`

- 各参数的含义如下：

| 参数             | 含义               |     |
| -------------- | ---------------- | --- |
| \`Host\`         | 自定义远程主机别名        |     |
| \`HostName\`     | 被控端的实际 IP 地址     |     |
| \`User\`         | 被控端的 Windows 用户名 |     |
| \`Port\`         | SSH 服务端口，默认为 22  |     |
| \`IdentityFile\` | 控制端的 SSH 私钥路径    |     |

保存后，也可以直接在 PowerShell 中通过别名连接。
\`\`\`powershell
ssh Desktop-LAN
\`\`\`

或者：
\`\`\`powershell
ssh Desktop-ZeroTier
\`\`\`

#### 建立远程连接

点击 VS Code 左下角的远程连接图标 \`><\`，或者按下 \`Ctrl + Shift + P\`，选择：
\`\`\`
Remote-SSH: Connect to Host...
\`\`\`

此时会显示刚刚配置的两个远程主机：
\`\`\`
Desktop-LAN
Desktop-ZeroTier
\`\`\`

根据当前网络环境选择对应的连接方式。

首次连接时，可能会要求选择 **主机**$A$ 的操作系统：
\`\`\`
Linux
Windows
macOS
\`\`\`

首次连接还可能要求确认 SSH 主机密钥指纹，核对无误后选择继续。随后 VS Code 会自动在被控端安装 VS Code Server，等待安装完成即可。

#### 打开远程项目

连接成功后，VS Code 左下角会显示：
\`\`\`
SSH: Desktop-LAN
\`\`\`

点击：
\`\`\`
文件（File）→ 打开文件夹（Open Folder）
\`\`\`

#### 验证远程开发环境

按下 \`\` Ctrl + \` \`\` 打开集成终端，依次执行：
\`\`\`powershell
hostname
whoami
nvidia-smi
\`\`\`

分别检查：
- 当前计算机名称是否为 **主机**$A$ 名称。
- 当前登录用户是否正确。
- 是否能够正常识别台式机的 NVIDIA 显卡。

如果使用 Python 和 PyTorch，还可以进一步检查 CUDA 是否可用：
\`\`\`powershell
import torch

print(torch.cuda.is_available())
print(torch.cuda.get_device_name(0))
\`\`\`

#### 安装远程扩展

部分 VS Code 插件需要在远程主机上单独安装，例如 Python、C/C++、Jupyter 等。

进入扩展市场，选择对应插件，点击：
\`\`\`
Install in SSH: Desktop-LAN
\`\`\`

至此，远程开发环境配置完成。

整个过程中，Surface 主要负责代码编辑和界面显示，代码编译、程序运行以及 GPU 运算均可以在远程台式机上完成。

#### 断开远程连接

点击左下角远程连接图标，选择：
\`\`\`
Close Remote Connection
\`\`\`

下次使用时，直接从 Remote Explorer（远程资源管理器）中选择已经配置好的主机即可，无需重复配置。


#### 验证远程连接

连接成功后执行：
\`\`\`
hostname
whoami
nvidia-smi
\`\`\`

分别确认远程计算机名称、登录用户以及显卡状态。

退出 SSH：
\`\`\`
exit
\`\`\`


### 日常使用

**主机**$A$ 查看 IP：
\`\`\`
ipconfig
\`\`\`

**主机**$B$：
\`\`\`
ssh Desktop-LAN
ssh Desktop-ZeroTier
\`\`\`

`,
});
