# 用 Surface 通过 SSH 远程连接台式机

我想在图书馆用 Surface 写代码，又想用上台式机的 NVIDIA 显卡。带着 Surface 出门，打开 VS Code，改的是台式机上的文件，跑程序也用台式机上的 Windows 原生 CUDA。至于装驱动、点安装窗口这些偶尔需要看桌面的事，交给 UU 远程就行。

最折腾的一点是，**两台电脑在 ZeroTier 里都有了 IP，我在 Surface 上连台式机，Windows 却把请求发给了 Wi-Fi 的默认网关。**

## 两台电脑都有了 IP，为什么还连不上？

2026 年 11 月 30 日，我先试了 Tailscale，当时用不了，就换成了 ZeroTier。到了 12 月 1 日，Surface 和台式机都已经加入同一个私有网络，授权通过，各自也分到了一个虚拟 IP。

12 月 13 日，在 Surface 上连台式机，测 SSH 的 22 端口失败，连 ping 也超时了。可在台式机本机测试，连它自己的 ZeroTier 地址能收到 OpenSSH 的响应，防火墙里也有允许 Surface 访问的规则。

这两个结果其实不矛盾。台式机连自己，整个过程都没经过图书馆的 Wi-Fi。要知道请求去了哪儿，得在 **Surface** 上看 Windows 选了哪张网卡。我把当时用的检查命令整理到了一起。

```powershell
$desktop = Read-Host '输入台式机的 ZeroTier IPv4 地址'
Test-NetConnection $desktop -Port 22 -InformationLevel Detailed |
    Format-List InterfaceAlias, SourceAddress, TcpTestSucceeded
Find-NetRoute -RemoteIPAddress $desktop |
    Format-List InterfaceAlias, DestinationPrefix, NextHop
```

当时查到了两条意料之外的路线。

| 从哪台电脑查 | 到对方的流量走了哪里 |
| --- | --- |
| Surface → 台式机 | WLAN 的默认网关 |
| 台式机 → Surface | 物理以太网的一条 `10.0.0.0/8` 路由 |

再看 ZeroTier 本身，Surface 一度能通过中继上线，台式机却显示 `OFFLINE`，中继也只短暂连上过。两边拿到了地址，但当时还没有一条稳定可用的路。至于具体是哪项网络条件导致的，没能确定。

## 换条路试试，结果又碰到 Connection refused

为了继续用 VS Code 的 Remote - SSH，我又试了微软的 Dev Tunnels。台式机上的 OpenSSH 已经在监听 22 端口，只要把这个端口转发到 Surface 本地，就能沿用 SSH。

两台电脑都装好 `devtunnel`，用同一个账号登录。先在台式机上运行下面的命令，记下输出的 Tunnel ID，保持窗口开着。

```powershell
devtunnel host -p 22
```

然后在 Surface 上连接这条隧道。

```powershell
$tunnel = Read-Host '输入台式机显示的 Tunnel ID'
devtunnel connect $tunnel
```

这次遇到的报错变成了 `Connection refused`。回头看，最容易弄混的是两端的端口。假设 Surface 上出现这样一行输出：

```text
Forwarding from 127.0.0.1:2222 to host port 22
```

左边的 `2222` 是 Surface 上的入口，右边的 `22` 是台式机上 SSH 服务的端口。这时要保留转发窗口，在 Surface 另开一个终端，运行 `ssh -p 2222 用户名@127.0.0.1`。这里的 `2222` 只是示例，实际端口看左边。

当时确认了台式机上的隧道进程还在，OpenSSH 也有响应。Surface 那边究竟在哪一步被拒绝，没留下足够的记录。好在后来，最早试的 ZeroTier 这条路走通了。

## 终于在台式机上看到了 Accepted publickey

12 月 14 日晚上，台式机上建好了公钥授权文件。这里有个 Windows 特有的细节。我这台电脑的 `sshd_config` 给管理员组单独指定了文件位置。

```text
Match Group administrators
    AuthorizedKeysFile __PROGRAMDATA__/ssh/administrators_authorized_keys
```

所以用管理员组里的账号登录时，要把 Surface 的**公钥**放到台式机的 `C:\ProgramData\ssh\administrators_authorized_keys`。普通用户默认用自己目录下的 `.ssh\authorized_keys`。私钥始终留在 Surface 上。

后来复盘时，我在台式机上翻了 OpenSSH 的登录记录。用管理员权限打开 PowerShell，就能这样查最近的公钥登录记录。

```powershell
Get-WinEvent -LogName 'OpenSSH/Operational' |
    Where-Object { $_.Message -match 'Accepted publickey' } |
    Select-Object -First 5 TimeCreated, Message
```

12 月 17 日早上 9 点 25 分 59 秒，日志里出现了 `Accepted publickey`。这条记录的来源 IP 正好是之前分给 Surface 的 ZeroTier 地址，用的是 Ed25519 公钥。随后一分钟里，同一把公钥又成功登录了两次，来源地址换了。

这条日志回答了我最关心的问题。**Surface 确实通过 ZeroTier 连到了台式机，台式机也接受了它的公钥。** 至于 13 日到 17 日之间具体是哪一步让网络恢复了，单看登录日志还原不出来。

## 下次去图书馆，怎么连？

在 Surface 的 `%USERPROFILE%\.ssh\config` 里给台式机起个别名。下面用 `win-cuda` 做示例，尖括号里的内容连同括号一起替换。

```sshconfig
Host win-cuda
    HostName <台式机的 ZeroTier IPv4 地址>
    User <台式机的 Windows 用户名>
    Port 22
```

这条连接直接走 ZeroTier，无需启动 Dev Tunnels。先在 Surface 的 PowerShell 里试一次。

```powershell
ssh win-cuda
```

首次连接时，先和台式机上的 SSH 主机密钥指纹核对，确认一致再接受。登录后，我会先敲两行命令。

```powershell
hostname
nvidia-smi
```

第一行看机器名，免得在 Surface 上跑了半天才发现终端开错了。第二行看远端系统能不能识别显卡和驱动。至于项目能不能用 CUDA，还要在项目自己的环境里实际跑一次。

接着在 Surface 的 VS Code 里按 `Ctrl + Shift + P`，选 `Remote-SSH: Connect to Host...`，再选 `win-cuda`。如果提示选择远端平台，就选 Windows。打开台式机上的项目目录，在 VS Code 终端再跑一次 `hostname`，看看两次输出是不是同一台机器。

下次再连不上，我会先看报错停在哪一步。**超时就查流量走哪张网卡，连本地隧道被拒绝就查转发端口，看到 `Permission denied` 再查账号和公钥。** 这次最有用的一行输出，反倒是最开始没想到要看的 `InterfaceAlias : WLAN`。

## 参考资料

- [Windows OpenSSH 的公钥认证与授权文件位置](https://learn.microsoft.com/en-us/windows-server/administration/openssh/openssh_keymanagement)
- [Dev Tunnels 命令与端口转发](https://learn.microsoft.com/en-us/azure/developer/dev-tunnels/cli-commands)
- [VS Code 通过 SSH 远程开发](https://code.visualstudio.com/docs/remote/ssh)
