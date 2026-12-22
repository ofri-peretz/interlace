---
'@interlace/ui': patch
---

The photo in the `PhotoUpload` crop dialog fills its frame again. It was drawn half a photo too far up and to the left, so the crop frame did not match what was cut.

Components: photo-upload-crop
