# Complete image-only ZIP (matched import)

Select the intended existing tree, then use its normal Import → ZIP/file picker. The package is accepted only as a **Merge** at the full tree root. Every original path must resolve exactly once; a single unresolved or ambiguous target stops the full operation before uploads. It never adds nodes, edits names, creates properties, or changes the tree structure. Review the count and confirm; save the resulting tree normally. The standard ZIP and matched import limits remain unchanged.

The first ZIP member must be the UTF-8 `manifest.json`, with this exact envelope:

```json
{"format":"aghsan-image-paths-v1","rows":[{"path":["Parent category","Node name"],"image":"file:images/Parent category/node.jpg"}]}
```

Paths are original node labels, from root level to target (exclude the tree name). Prefer segment arrays: a label can itself contain `›`, `/`, or other separators. A legacy `›`-delimited string also works, but cannot distinguish a literal `›` within a label. The file names are relative to the ZIP and can have nested `images/...` folders; each must be unique and referenced exactly once. Use PNG, JPEG or WebP with the matching extension and **ZIP_STORED**, not DEFLATE, for every entry. The manifest must be first and no other data files are accepted.

Limits: 2,500 images/targets, 1 MiB per image, 8 MiB manifest, 256 MiB complete ZIP. To package a 2,240-node tree, keep the average image size below approximately 110 KiB. Files use normalized NFC names. Optional explicit directory members are accepted; no ZIP64, encryption, or data descriptors. Use a seekable output file, for example Python's `zipfile.ZipFile(..., compression=zipfile.ZIP_STORED, allowZip64=False)` with `writestr('manifest.json', json.dumps(manifest,ensure_ascii=False))` before adding the referenced image files. Use the application's file picker, not the native Share intent, whose smaller media limit still applies.

The reader validates the central directory, paths, local headers, per-entry lengths, CRCs and image signatures, using bounded Blob slices rather than inflating the entire archive. The app uploads validated images through existing private, authenticated media endpoints after confirmation. The destination is preflighted before the upload and again after it. A failed upload does not commit any tree changes; retry in the same preview reuses already-successful uploads. Closing the preview releases its file references. Previously uploaded but unattached files are subject to the existing orphan cleanup workflow.
