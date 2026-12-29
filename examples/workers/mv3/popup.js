const output = document.querySelector("#scores");
async function send(type) {
  try {
    const result = await chrome.runtime.sendMessage(type);
    output.textContent = result.error ?? result.rows.map(r => r.score).join(", ");
  } catch (error) {
    output.textContent = String(error);
  }
}
document.querySelector("#add").onclick = () => send("add");
send("top");
