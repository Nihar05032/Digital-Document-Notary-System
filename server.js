const http = require("http");
const fs = require("fs");
const path = require("path");
const { Blockchain, hashDocument } = require("./src/blockchain");

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const blockchain = new Blockchain();

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8"
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload, null, 2));
}

function sendFile(response, filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[extension] || "application/octet-stream";
  const stream = fs.createReadStream(filePath);

  response.writeHead(200, { "Content-Type": contentType });
  stream.pipe(response);
  stream.on("error", () => {
    sendJson(response, 500, { error: "Unable to read the requested file." });
  });
}

function parseBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk.toString();

      if (body.length > 30 * 1024 * 1024) {
        reject(new Error("Payload too large."));
        request.destroy();
      }
    });

    request.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error("Invalid JSON body."));
      }
    });

    request.on("error", reject);
  });
}

function decodeBase64File(fileData) {
  return Buffer.from(fileData, "base64");
}

function buildPublicBlock(block) {
  return {
    index: block.index,
    timestamp: block.timestamp,
    previousHash: block.previousHash,
    nonce: block.nonce,
    hash: block.hash,
    data: block.data
  };
}

async function handleApi(request, response) {
  if (request.method === "GET" && request.url === "/api/chain") {
    sendJson(response, 200, {
      metrics: blockchain.getMetrics(),
      chain: blockchain.chain.map(buildPublicBlock)
    });
    return;
  }

  if (request.method === "POST" && request.url === "/api/notarize") {
    const body = await parseBody(request);
    const { fileData, fileName, mimeType } = body;

    if (!fileData || !fileName) {
      sendJson(response, 400, {
        error: "fileName and fileData are required."
      });
      return;
    }

    const buffer = decodeBase64File(fileData);
    const documentHash = hashDocument(buffer);
    const alreadyExists = blockchain.hasDocument(documentHash);

    const block = blockchain.addDocumentRecord({
      action: "NOTARIZE",
      fileName,
      mimeType: mimeType || "application/octet-stream",
      sizeInBytes: buffer.length,
      documentHash,
      note: "Only the document hash is stored on the blockchain ledger."
    });

    sendJson(response, 201, {
      message: alreadyExists
        ? "Document hash already existed. A new proof block was still added."
        : "Document notarized successfully.",
      documentHash,
      duplicateHashFound: alreadyExists,
      block: buildPublicBlock(block),
      metrics: blockchain.getMetrics()
    });
    return;
  }

  if (request.method === "POST" && request.url === "/api/verify") {
    const body = await parseBody(request);
    const { fileData, fileName } = body;

    if (!fileData || !fileName) {
      sendJson(response, 400, {
        error: "fileName and fileData are required."
      });
      return;
    }

    const buffer = decodeBase64File(fileData);
    const documentHash = hashDocument(buffer);
    const matches = blockchain.findDocumentByHash(documentHash);

    sendJson(response, 200, {
      verified: matches.length > 0,
      fileName,
      documentHash,
      matches: matches.map(buildPublicBlock),
      message:
        matches.length > 0
          ? "Hash match found. The uploaded file has an existing notarized fingerprint."
          : "No matching hash was found. This file was changed or never notarized.",
      metrics: blockchain.getMetrics()
    });
    return;
  }

  sendJson(response, 404, { error: "API route not found." });
}

const server = http.createServer(async (request, response) => {
  try {
    if (request.url.startsWith("/api/")) {
      await handleApi(request, response);
      return;
    }

    const requestPath =
      request.url === "/" ? "/index.html" : decodeURIComponent(request.url);
    const filePath = path.normalize(path.join(PUBLIC_DIR, requestPath));

    if (!filePath.startsWith(PUBLIC_DIR)) {
      sendJson(response, 403, { error: "Access denied." });
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      sendJson(response, 404, { error: "Page not found." });
      return;
    }

    sendFile(response, filePath);
  } catch (error) {
    sendJson(response, 500, {
      error: error.message || "Unexpected server error."
    });
  }
});

server.listen(PORT, () => {
  console.log(`Document Notary demo running at http://localhost:${PORT}`);
});
