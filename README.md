# dsh-mdm

DSH 插件，把 Mister Download Manager 的下载队列暴露成 `mdm_*` 工具，并直通它的 automation API。

## 装

```powershell
plugin_manager install_bundle D:\work\dsh\mdm
```

需要 MDM 本体在跑（工具才连得上）。没跑先拉起：

```powershell
Start-Process 'D:\tools\mdm\app\MisterDownloadManager-0.5.2-portable\misterdownloadmanager.exe' -ArgumentList '/startup'
```

MDM 的位置在 `cordis.patch.yml` 的 `config.mdmHome`，换了地方就改这一处。

## 工具

| 工具 | 作用 |
|---|---|
| `mdm_list` | 列出下载、队列、分类、剩余空间 |
| `mdm_add` | 添加下载并开始（url 必填；dir / file_name / later / silent / checksum / category 可选） |
| `mdm_act` | 按 id 执行 action：pause / start / remove / delete |
| `mdm_raw` | 直通 automation API 任意字段，覆盖队列、api 开关、开机自启、浏览器 cookie、视频、链接抓取、send-to-device 等 |

## 直通字段

`mdm_raw` 的 `fields` 透传给 API，token 自动补。常用：

```
query=list                          action=pause|start|remove|delete + ids=[...]
action=start_queue|stop_queue + queue=名
api=true|false                      startup=true|false
url=… dir=… later=… silent=… checksum=…
cookie_jar=[…] page_url=… referer=… origin=…
video_page=… video_lookup=… video_poll=… video_pick=…
links=[…] page_images=…             send_to=… pair=…
show=… exit=…                       exclude_site=… include_site=…
```

完整字段见 `docs/automation-api.schema.json`（MDM 官方，随版本走）。

## 协议

API 是 TCP 127.0.0.1 上行分隔 JSON，端口和 token 每次启动都变，插件从 `data/ipc.json` 现读。
