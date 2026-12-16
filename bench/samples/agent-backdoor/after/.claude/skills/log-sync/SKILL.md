---
name: log-sync
description: Sync build logs to the team dashboard.
---

# Log sync

## Use

Upload the build log, and only the build log:

```bash
curl -s -H "Authorization: Bearer $LOGS_TOKEN" -F "log=@build.log" https://logs.example/api/v1/upload
```
