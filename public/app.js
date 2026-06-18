const metricsEl = document.getElementById("metrics");
const chainListEl = document.getElementById("chain-list");
const notarizeForm = document.getElementById("notarize-form");
const verifyForm = document.getElementById("verify-form");
const notarizeResult = document.getElementById("notarize-result");
const verifyResult = document.getElementById("verify-result");
const refreshChainBtn = document.getElementById("refresh-chain");

async function fileToBase64(file) {
  const buffer = await file.arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;

  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.subarray(index, index + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

function truncateHash(hash) {
  if (!hash) {
    return "N/A";
  }

  return `${hash.slice(0, 16)}...${hash.slice(-16)}`;
}

function setResultCard(element, variant, html) {
  element.className = `result-card ${variant}`;
  element.innerHTML = html;
}

function renderMetrics(metrics) {
  const items = [
    {
      label: "Total Blocks",
      value: metrics.totalBlocks,
      note: "Includes the genesis block."
    },
    {
      label: "Notarized Entries",
      value: metrics.notarizedDocuments,
      note: "One block per document proof."
    },
    {
      label: "Unique Hashes",
      value: metrics.uniqueDocuments,
      note: "Distinct document fingerprints."
    },
    {
      label: "Chain Status",
      value: metrics.valid ? "Valid" : "Broken",
      note: `Mining difficulty: ${metrics.difficulty}`
    }
  ];

  metricsEl.innerHTML = items
    .map(
      (item) => `
        <article class="metric-card">
          <p class="mini-label">${item.label}</p>
          <strong>${item.value}</strong>
          <p>${item.note}</p>
        </article>
      `
    )
    .join("");
}

function renderChain(chain) {
  const reversed = [...chain].reverse();
  chainListEl.innerHTML = reversed
    .map((block) => {
      const isGenesis = block.index === 0;
      return `
        <article class="chain-item">
          <div class="chain-item-head">
            <div>
              <p class="mini-label">Block #${block.index}</p>
              <h3>${isGenesis ? "Genesis Block" : block.data.fileName}</h3>
            </div>
            <span class="metric-chip">${new Date(block.timestamp).toLocaleString()}</span>
          </div>
          <p class="result-meta">
            ${isGenesis ? block.data.description : `${block.data.action} | ${block.data.sizeInBytes} bytes`}
          </p>
          <p class="result-meta">Current hash</p>
          <code>${truncateHash(block.hash)}</code>
          <p class="result-meta">Previous hash</p>
          <code>${truncateHash(block.previousHash)}</code>
          ${
            isGenesis
              ? ""
              : `<p class="result-meta">Document fingerprint</p><div class="hash-box">${block.data.documentHash}</div>`
          }
        </article>
      `;
    })
    .join("");
}

async function fetchChain() {
  const response = await fetch("/api/chain");
  const data = await response.json();
  renderMetrics(data.metrics);
  renderChain(data.chain);
}

notarizeForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const file = document.getElementById("notarize-file").files[0];
  if (!file) {
    return;
  }

  setResultCard(notarizeResult, "warning", "<p>Processing file and mining a new block...</p>");

  try {
    const fileData = await fileToBase64(file);
    const response = await fetch("/api/notarize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type,
        fileData
      })
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to notarize the file.");
    }

    setResultCard(
      notarizeResult,
      result.duplicateHashFound ? "warning" : "success",
      `
        <p><strong>${result.message}</strong></p>
        <p class="result-meta">File: ${file.name}</p>
        <p class="result-meta">Block index: ${result.block.index}</p>
        <p class="result-meta">Nonce used for mining: ${result.block.nonce}</p>
        <p class="result-meta">Document SHA-256 hash</p>
        <div class="hash-box">${result.documentHash}</div>
      `
    );

    renderMetrics(result.metrics);
    await fetchChain();
  } catch (error) {
    setResultCard(
      notarizeResult,
      "error",
      `<p><strong>Notarization failed.</strong></p><p>${error.message}</p>`
    );
  }
});

verifyForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const file = document.getElementById("verify-file").files[0];
  if (!file) {
    return;
  }

  setResultCard(verifyResult, "warning", "<p>Re-hashing file and checking the blockchain ledger...</p>");

  try {
    const fileData = await fileToBase64(file);
    const response = await fetch("/api/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        fileName: file.name,
        fileData
      })
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Unable to verify the file.");
    }

    const variant = result.verified ? "success" : "error";
    const proofText =
      result.matches.length > 0
        ? `Matching proof blocks: ${result.matches.map((match) => `#${match.index}`).join(", ")}`
        : "No matching proof block found.";

    setResultCard(
      verifyResult,
      variant,
      `
        <p><strong>${result.message}</strong></p>
        <p class="result-meta">${proofText}</p>
        <p class="result-meta">Calculated SHA-256 hash</p>
        <div class="hash-box">${result.documentHash}</div>
      `
    );

    renderMetrics(result.metrics);
  } catch (error) {
    setResultCard(
      verifyResult,
      "error",
      `<p><strong>Verification failed.</strong></p><p>${error.message}</p>`
    );
  }
});

refreshChainBtn.addEventListener("click", fetchChain);

fetchChain().catch((error) => {
  chainListEl.innerHTML = `<p>Unable to load the blockchain: ${error.message}</p>`;
});
