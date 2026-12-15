# Firestore Security Specification

## 1. Data Invariants
1. Every document in `/students/{studentId}` must have a valid alphanumeric/hyphen/underscore document ID (`<= 64` chars) matching `incoming().id == studentId`.
2. Every `StudentRecord` document must strictly contain only the allowed schema keys (`id`, `serialNumber`, `classGroup`, `name`, `code`, `monthExam1`, `eval1`, `eval2`, `eval3`, `eval4`, `eval5`, `monthExam2`, and optional `isCustom`, `updatedAt`). Shadow/ghost fields are strictly rejected.
3. Every string field in `StudentRecord` has a strict `.size()` upper bound (`name <= 120`, `code <= 24`, `classGroup <= 16`, grade strings `<= 16`) to prevent resource exhaustion and value poisoning.
4. `serialNumber` must be an integer or number between `1` and `10000`.
5. `/portal_meta/{metaId}` only permits `metaId == 'seed_status'` with strict keys `['seeded', 'updatedAt']`.
6. Any unmatched collection path is denied by default (`match /{document=**} { allow read, write: if false; }`).
