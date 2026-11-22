ObjC.import('CoreGraphics');
const list = ObjC.deepUnwrap(
  ObjC.castRefToObject($.CGWindowListCopyWindowInfo($.kCGWindowListOptionAll, 0)),
);
const hit = list.find(
  (w) =>
    w.kCGWindowOwnerName === 'Ghostty' &&
    w.kCGWindowLayer === 0 &&
    /Claude/i.test(w.kCGWindowName || ''),
);
hit ? String(hit.kCGWindowNumber) : '';
