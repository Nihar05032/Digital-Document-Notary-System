const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

class Blockchain {
  constructor(options = {}) {
    this.chainFile =
      options.chainFile || path.join(process.cwd(), "data", "blockchain.json");
    this.difficulty = options.difficulty || 3;
    this.chain = [];

    this.ensureStorage();
    this.loadChain();
  }

  ensureStorage() {
    const dir = path.dirname(this.chainFile);

    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (!fs.existsSync(this.chainFile)) {
      const genesisBlock = this.createGenesisBlock();
      fs.writeFileSync(this.chainFile, JSON.stringify([genesisBlock], null, 2));
    }
  }

  loadChain() {
    const stored = fs.readFileSync(this.chainFile, "utf8");
    this.chain = JSON.parse(stored);
  }

  saveChain() {
    fs.writeFileSync(this.chainFile, JSON.stringify(this.chain, null, 2));
  }

  createGenesisBlock() {
    const block = {
      index: 0,
      timestamp: new Date().toISOString(),
      previousHash: "0",
      nonce: 0,
      data: {
        label: "Genesis Block",
        description: "Initial block for the document notary ledger."
      }
    };

    return {
      ...block,
      hash: this.calculateHash(block)
    };
  }

  calculateHash(block) {
    const payload = [
      block.index,
      block.timestamp,
      block.previousHash,
      block.nonce,
      JSON.stringify(block.data)
    ].join("|");

    return crypto.createHash("sha256").update(payload).digest("hex");
  }

  mineBlock(block) {
    const prefix = "0".repeat(this.difficulty);
    let mined = {
      ...block,
      hash: this.calculateHash(block)
    };

    while (!mined.hash.startsWith(prefix)) {
      mined.nonce += 1;
      mined.hash = this.calculateHash(mined);
    }

    return mined;
  }

  addDocumentRecord(documentRecord) {
    const previousBlock = this.chain[this.chain.length - 1];

    const block = {
      index: this.chain.length,
      timestamp: new Date().toISOString(),
      previousHash: previousBlock.hash,
      nonce: 0,
      data: documentRecord
    };

    const minedBlock = this.mineBlock(block);
    this.chain.push(minedBlock);
    this.saveChain();

    return minedBlock;
  }

  findDocumentByHash(documentHash) {
    return this.chain.filter(
      (block) => block.data && block.data.documentHash === documentHash
    );
  }

  hasDocument(documentHash) {
    return this.findDocumentByHash(documentHash).length > 0;
  }

  isChainValid() {
    for (let index = 1; index < this.chain.length; index += 1) {
      const currentBlock = this.chain[index];
      const previousBlock = this.chain[index - 1];
      const recalculatedHash = this.calculateHash({
        index: currentBlock.index,
        timestamp: currentBlock.timestamp,
        previousHash: currentBlock.previousHash,
        nonce: currentBlock.nonce,
        data: currentBlock.data
      });

      if (currentBlock.hash !== recalculatedHash) {
        return false;
      }

      if (currentBlock.previousHash !== previousBlock.hash) {
        return false;
      }
    }

    return true;
  }

  getMetrics() {
    const notarizedBlocks = this.chain.filter(
      (block) => block.data && block.data.documentHash
    );
    const uniqueHashes = new Set(
      notarizedBlocks.map((block) => block.data.documentHash)
    );

    return {
      totalBlocks: this.chain.length,
      notarizedDocuments: notarizedBlocks.length,
      uniqueDocuments: uniqueHashes.size,
      difficulty: this.difficulty,
      valid: this.isChainValid()
    };
  }
}

function hashDocument(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

module.exports = {
  Blockchain,
  hashDocument
};
