
const money = value =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(value);

const today = () => {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000)
    .toISOString().slice(0, 10);
};

const categories = {
  income: ["Salary", "Business", "Investment", "Other"],
  expense: [
    "Food", "Travel", "Shopping", "Bills",
    "Health", "Entertainment", "Education", "Other"
  ]
};

function showMessage(message) {
  alert(message);
}

async function renderDashboard() {
  try {
    const transactions = await getTransactions();

    const income = transactions
      .filter(t => t.type === "income")
      .reduce((sum, t) => sum + t.amount, 0);

    const expenses = transactions
      .filter(t => t.type === "expense")
      .reduce((sum, t) => sum + t.amount, 0);

    const month = today().slice(0, 7);

    const monthlySpent = transactions
      .filter(t => t.type === "expense" && t.date.startsWith(month))
      .reduce((sum, t) => sum + t.amount, 0);

    document.getElementById("balance").textContent =
      money(income - expenses);

    document.getElementById("income").textContent =
      money(income);

    document.getElementById("expenses").textContent =
      money(expenses);

    document.getElementById("transaction-count").textContent =
      transactions.length;

    document.getElementById("monthly-spent").textContent =
      money(monthlySpent);

    document.getElementById("current-month").textContent =
      new Date().toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric"
      });

    const list = document.getElementById("transaction-list");

    if (!transactions.length) {
      list.innerHTML = `
        <div class="empty-state">
          <span>💸</span>
          <h3>No transactions yet</h3>
          <p>Your transactions will appear here.</p>
        </div>`;
      return;
    }

    transactions.sort((a, b) =>
      b.date.localeCompare(a.date) || b.id - a.id
    );

    list.innerHTML = transactions.map(t => `
      <div class="transaction-item">
        <div class="transaction-info">
          <strong>${escapeHTML(t.category)}</strong>
          <span>${escapeHTML(t.note || "No description")} · ${escapeHTML(t.date)}</span>
        </div>
        <div class="transaction-value">
          <strong class="${t.type}">
            ${t.type === "income" ? "+" : "-"}${money(t.amount)}
          </strong>
          <button class="delete-button" data-id="${t.id}">
            Delete
          </button>
        </div>
      </div>
    `).join("");

  } catch (error) {
    console.error(error);
    showMessage("Unable to load transactions. Please reload the app.");
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function openTransactionForm() {
  const oldForm = document.getElementById("transaction-modal");
  if (oldForm) oldForm.remove();

  const modal = document.createElement("div");
  modal.id = "transaction-modal";
  modal.className = "modal";

  modal.innerHTML = `
    <form class="modal-content" id="transaction-form">
      <h2>Add transaction</h2>

      <label for="type">Transaction type</label>
      <select id="type">
        <option value="expense">Expense</option>
        <option value="income">Income</option>
      </select>

      <label for="amount">Amount (₹)</label>
      <input id="amount" type="number"
        min="0.01" max="1000000000" step="0.01"
        placeholder="Enter amount" required>

      <label for="category">Category</label>
      <select id="category"></select>

      <label for="date">Date</label>
      <input id="date" type="date" value="${today()}" required>

      <label for="note">Description (optional)</label>
      <input id="note" type="text"
        maxlength="100" placeholder="e.g. Lunch">

      <div class="modal-actions">
        <button type="button" id="cancel-form">Cancel</button>
        <button type="submit" class="save-button">Save transaction</button>
      </div>
    </form>
  `;

  document.body.appendChild(modal);

  const typeInput = modal.querySelector("#type");
  const categoryInput = modal.querySelector("#category");

  function updateCategories() {
    categoryInput.innerHTML = categories[typeInput.value]
      .map(c => `<option value="${c}">${c}</option>`)
      .join("");
  }

  typeInput.addEventListener("change", updateCategories);
  updateCategories();

  modal.querySelector("#cancel-form").onclick = () => modal.remove();

  modal.addEventListener("click", event => {
    if (event.target === modal) modal.remove();
  });

  modal.querySelector("#transaction-form")
    .addEventListener("submit", async event => {
      event.preventDefault();

      const amount = Number(modal.querySelector("#amount").value);
      const date = modal.querySelector("#date").value;
      const type = typeInput.value;
      const category = categoryInput.value;
      const note = modal.querySelector("#note").value.trim();

      if (!Number.isFinite(amount) ||
          amount <= 0 ||
          amount > 1000000000 ||
          !date ||
          !category) {
        showMessage("Please enter valid transaction details.");
        return;
      }

      try {
        await addTransaction({
          type,
          amount,
          date,
          category,
          note,
          createdAt: new Date().toISOString()
        });

        modal.remove();
        await renderDashboard();
      } catch (error) {
        console.error(error);
        showMessage("Could not save transaction.");
      }
    });
}

document.getElementById("add-transaction")
  .addEventListener("click", openTransactionForm);

document.getElementById("transaction-list")
  .addEventListener("click", async event => {
    const button = event.target.closest(".delete-button");
    if (!button) return;

    if (!confirm("Delete this transaction?")) return;

    try {
      await deleteTransaction(button.dataset.id);
      await renderDashboard();
    } catch (error) {
      console.error(error);
      showMessage("Unable to delete transaction.");
    }
  });

renderDashboard();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./service-worker.js")
      .then(() => {
        console.log("Offline support activated!");
      })
      .catch(error => {
        console.error("Service worker error:", error);
      });
  });
}

