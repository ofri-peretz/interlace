---
'@interlace/ui': patch
---

ReflectionCard saves a reflection once. After "Save", a second tap with nothing changed called `onSave` again, so a shared reflection reached the room's wall twice. Editing the text or the share box makes it a new reflection that can be saved again.

Components: reflection-card
Kind: Fix
