# Homepage linked exam date visibility

A future active database event is not itself public authority. The homepage list now requires a scalar exam reference to a nondeleted published parent with the exact current short name and numeric exam cycle, before the result limit. Orphan, draft, scheduled, deleted, malformed or mismatched references cannot leak event labels or crowd out visible events. The existing indexed upcoming-event match/order and bounded aggregate timeout remain; lookup uses the parent's built-in ID index. No new indexes, production reads or mutations are necessary. Results omit the parent join and private editorial source note.

The separately reviewed issuer-manifest admission calendar and special schedule rules remain independent and unchanged. This does not claim event timing, registration or results status is live-confirmed. Changed feed cache key avoids reusing prior unsafe records; immutable deployed static pages still need a normal verified deployment.
