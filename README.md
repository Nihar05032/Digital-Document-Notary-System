# Digital Document Notary System

This micro project demonstrates a simple blockchain-based document notarization workflow:

- Upload any file
- Generate a SHA-256 hash for the file
- Store that hash inside a mined blockchain block
- Upload the file later and verify it by re-hashing and comparing the stored fingerprint

## Why this project matters

This demo shows how blockchain can be used for document integrity without exposing the original file contents. That makes it useful for:

- Legal agreements
- Contracts
- Certificates
- Academic documents
- Any record that should prove it was not modified after notarization

## Project features

- No external dependencies
- Node.js backend using built-in modules only
- Blockchain ledger persisted in `data/blockchain.json`
- SHA-256 hashing for document fingerprints
- Proof-of-work style mining with nonce values
- Browser UI to notarize, verify, and inspect the chain

## Folder structure

```text
.
|-- data/
|   `-- blockchain.json
|-- public/
|   |-- app.js
|   |-- index.html
|   `-- styles.css
|-- src/
|   `-- blockchain.js
|-- package.json
`-- server.js
```

## How to run

1. Open a terminal in the project folder.
2. Start the server:

```bash
node server.js
```

3. Open [http://localhost:3000](http://localhost:3000)

## How the workflow works

### Notarization

1. The user uploads a file.
2. The server generates a SHA-256 hash of the file.
3. A new block is created containing:
   - file name
   - file size
   - hash of the file
   - previous block hash
4. The block is mined until its hash satisfies the proof-of-work difficulty.
5. The block is saved to the blockchain ledger.

### Verification

1. The user uploads a file again.
2. The system re-generates its SHA-256 hash.
3. The blockchain is searched for the same hash.
4. If a match exists, the file is verified as unchanged.
5. If there is no match, the file was modified or never notarized.

## Important note

This is an educational micro project, not a production-grade legal notarization platform. In a real system, you would typically:

- anchor the proof to a public blockchain
- add digital signatures and user identity
- store audit logs
- secure uploads and access control
- support large files with streaming hashes
