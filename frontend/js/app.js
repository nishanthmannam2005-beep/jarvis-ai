
console.log("Nova AI Executive Assistant Loaded!");

const API = "http://127.0.0.1:8000";
// ==================================
// 1. NAVIGATION
// ==================================

const menuItems = document.querySelectorAll(".sidebar nav a");
const pages = document.querySelectorAll(".page");

menuItems.forEach(item => {
    item.addEventListener("click", function(event) {
        event.preventDefault();

        const pageId = this.getAttribute("href").substring(1);

        // Update sidebar
        menuItems.forEach(link => link.classList.remove("active"));
        this.classList.add("active");

        // Hide all pages
        pages.forEach(page => {
            page.classList.remove("active");
            page.classList.add("hidden");
        });

        // Show selected page
        const selectedPage = document.getElementById(pageId);

        if (selectedPage) {
            selectedPage.classList.remove("hidden");
            selectedPage.classList.add("active");
        }

        // Update heading
        document.getElementById("page-heading").textContent =
            this.textContent.trim();

    });
});
// ==========================================
// 2. AI CHAT WITH STREAMING
// ==========================================

const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("chat-input");
const chatMessages = document.getElementById("chat-messages");

function addChatMessage(message, type) {
    const element = document.createElement("div");

    element.className = "message " + type;
    element.textContent = message;

    chatMessages.appendChild(element);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    return element;
}

if (chatForm && userInput && chatMessages) {

    chatForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const message = userInput.value.trim();

        if (!message) return;

        addChatMessage(message, "user-message");

        userInput.value = "";
        userInput.disabled = true;

        const aiMessage = addChatMessage(
            "Thinking...",
            "ai-message"
        );

        try {

            const response = await fetch(
                `${API}/api/assistant-chat`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ message })
                }
            );

            if (!response.ok || !response.body) {
                throw new Error("Backend connection failed");
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();

            let buffer = "";
            let receivedText = false;
            let finished = false;

            aiMessage.textContent = "";

            while (!finished) {

                const { value, done } = await reader.read();

                if (done) break;

                buffer += decoder.decode(value, { stream: true });

                const events = buffer.split("\n\n");
                buffer = events.pop() || "";

                for (const eventText of events) {

                    const line = eventText
                        .split("\n")
                        .find(line => line.startsWith("data: "));

                    if (!line) continue;

                    const data = line.substring(6);

                    if (data === "[DONE]") {
                        finished = true;
                        break;
                    }

                    try {

                        const result = JSON.parse(data);

                        if (result.error) {
                            throw new Error(result.error);
                        }

                        if (result.token) {
                            aiMessage.textContent += result.token;
                            receivedText = true;
                            chatMessages.scrollTop =
                                chatMessages.scrollHeight;
                        }

                    } catch (error) {
                        if (error.message !== "Unexpected end of JSON input") {
                            throw error;
                        }
                    }
                }
            }

            if (!receivedText) {
                aiMessage.textContent =
                    "No response received from AI.";
            }

        } catch (error) {

            console.error("AI Chat Error:", error);

            aiMessage.textContent =
                "Unable to connect to AI. " + error.message;

        } finally {

            userInput.disabled = false;
            userInput.focus();

        }

        chatMessages.scrollTop = chatMessages.scrollHeight;

    });

}


// ==========================================
// 3. TASK MANAGEMENT
// ==========================================

const taskForm = document.getElementById("task-form");
const taskList = document.getElementById("task-list");

let tasks = [];

async function loadTasks() {

    if (!taskList) return;

    try {

        const response = await fetch(`${API}/api/tasks`);

        if (!response.ok) {
            throw new Error("Unable to load tasks");
        }

        tasks = await response.json();

        displayTasks();
        updateDashboard();

    } catch (error) {

        console.error("Task Loading Error:", error);

        taskList.textContent =
            "Unable to load tasks. Check your backend.";

    }
}


function displayTasks() {

    if (!taskList) return;

    taskList.innerHTML = "";

    if (tasks.length === 0) {
        taskList.textContent = "No tasks yet. Add your first task!";
        return;
    }

    tasks.forEach(task => {

        const item = document.createElement("div");
        item.className = "task-item";

        if (task.completed) {
            item.classList.add("completed");
        }

        const title = document.createElement("h3");
        title.textContent = task.title;

        const description = document.createElement("p");
        description.textContent =
            task.description || "No description";

        const priority = document.createElement("p");
        priority.textContent =
            "Priority: " + (task.priority || "Medium");

        const date = document.createElement("p");
        date.textContent =
            "Due date: " + (task.due_date || "Not set");

        const status = document.createElement("p");
        status.textContent =
            task.completed ? "Completed" : "Pending";

        const completeButton = document.createElement("button");
        completeButton.textContent =
            task.completed ? "Undo" : "Complete";

        completeButton.addEventListener("click", () => {
            updateTask(task.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-task";

        deleteButton.addEventListener("click", () => {
            deleteTask(task.id);
        });

        item.append(
            title,
            description,
            priority,
            date,
            status,
            completeButton,
            deleteButton
        );

        taskList.appendChild(item);

    });

}


async function updateTask(id) {

    try {

        const response = await fetch(
            `${API}/api/tasks/${id}`,
            { method: "PATCH" }
        );

        if (!response.ok) {
            throw new Error("Task update failed");
        }

        await loadTasks();
        await loadAnalytics();

    } catch (error) {

        console.error(error);
        alert("Unable to update task.");

    }

}


async function deleteTask(id) {

    if (!confirm("Delete this task?")) return;

    try {

        const response = await fetch(
            `${API}/api/tasks/${id}`,
            { method: "DELETE" }
        );

        if (!response.ok) {
            throw new Error("Task deletion failed");
        }

        await loadTasks();
        await loadAnalytics();

    } catch (error) {

        console.error(error);
        alert("Unable to delete task.");

    }

}


// ADD TASK

if (taskForm) {

    taskForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const titleInput = document.getElementById("task-input");

        const task = {
            title: titleInput.value.trim(),
            description: "",
            priority: "Medium",
            date: ""
        };

        if (!task.title) return;

        try {

            const response = await fetch(
                `${API}/api/tasks`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(task)
                }
            );

            if (!response.ok) {
                throw new Error("Task could not be saved");
            }

            taskForm.reset();

            await loadTasks();
            await loadAnalytics();

        } catch (error) {

            console.error(error);
            alert("Unable to add task: " + error.message);

        }

    });

}


// ==========================================
// 4. DOCUMENT MANAGEMENT
// ==========================================

const documentForm = document.getElementById("document-form");
const documentList = document.getElementById("document-list");

async function loadDocuments() {

    if (!documentList) return;

    try {

        const response = await fetch(`${API}/api/documents`);

        if (!response.ok) {
            throw new Error("Unable to load documents");
        }

        const documents = await response.json();

        documentList.innerHTML = "";

        if (documents.length === 0) {
            documentList.textContent =
                "No documents uploaded yet.";
        }

        documents.forEach(doc => {

            const item = document.createElement("div");
            item.className = "document-item";

            const title = document.createElement("h3");
            title.textContent = doc.filename;

            const viewButton = document.createElement("button");
            viewButton.textContent = "View";

            viewButton.addEventListener("click", async () => {

                try {

                    const response = await fetch(
                        `${API}/api/documents/${doc.id}/text`
                    );

                    if (!response.ok) {
                        throw new Error("Unable to read document");
                    }

                    const data = await response.json();

                    alert(
                        data.content ||
                        data.text ||
                        "No readable text found."
                    );

                } catch (error) {

                    console.error(error);
                    alert("Unable to view document.");

                }

            });

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-document";

            deleteButton.addEventListener("click", () => {
                deleteDocument(doc.id);
            });

            item.append(title, viewButton, deleteButton);
            documentList.appendChild(item);

        });

        updateDashboard();

    } catch (error) {

        console.error("Document Error:", error);

        documentList.textContent =
            "Unable to load documents. Check backend.";

    }

}


// UPLOAD DOCUMENT

if (documentForm) {

    documentForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const fileInput =
            document.getElementById("document-file");

        const file = fileInput.files[0];

        if (!file) {
            alert("Please select a document.");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        try {

            const response = await fetch(
                `${API}/api/documents/upload`,
                {
                    method: "POST",
                    body: formData
                }
            );

            if (!response.ok) {
                throw new Error("Upload failed");
            }

            documentForm.reset();

            await loadDocuments();
            await loadAnalytics();

            alert("Document uploaded successfully!");

        } catch (error) {

            console.error(error);
            alert("Document upload failed: " + error.message);

        }

    });

}


// DELETE DOCUMENT

async function deleteDocument(id) {

    if (!confirm("Delete this document?")) return;

    try {

        const response = await fetch(
            `${API}/api/documents/${id}`,
            { method: "DELETE" }
        );

        if (!response.ok) {
            throw new Error("Document deletion failed");
        }

        await loadDocuments();
        await loadAnalytics();

    } catch (error) {

        console.error(error);
        alert("Unable to delete document.");

    }

}


// ==========================================
// 5. MEMORY MANAGEMENT
// ==========================================

const memoryForm = document.getElementById("memory-form");
const memoryList = document.getElementById("memory-list");
const memoryCount = document.getElementById("memory-count");

async function loadMemories() {

    if (!memoryList) return;

    try {

        const response = await fetch(`${API}/api/memories`);

        if (!response.ok) {
            throw new Error("Unable to load memories");
        }

        const memories = await response.json();

        memoryList.innerHTML = "";

        if (memoryCount) {
            memoryCount.textContent = memories.length;
        }

        if (memories.length === 0) {
            memoryList.textContent = "No memories saved yet.";
        }

        memories.forEach(memory => {

            const item = document.createElement("div");
            item.className = "memory-item";

            const title = document.createElement("h3");
            title.textContent = memory.title;

            const category = document.createElement("p");
            category.textContent = "Category: " + memory.category;

            const content = document.createElement("p");
            content.textContent = memory.content;

            const date = document.createElement("small");
            date.textContent =
                "Saved: " + (memory.created_at || "");

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-task";

            deleteButton.addEventListener("click", () => {
                deleteMemory(memory.id);
            });

            item.append(
                title,
                category,
                content,
                date,
                deleteButton
            );

            memoryList.appendChild(item);

        });

    } catch (error) {

        console.error("Memory Error:", error);

        memoryList.textContent =
            "Unable to load memories. Check backend.";

    }

}


// ADD MEMORY

if (memoryForm) {

    memoryForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const memory = {
            title: document.getElementById("memory-title").value.trim(),
            category: document.getElementById("memory-category").value,
            content: document.getElementById("memory-content").value.trim()
        };

        if (!memory.title || !memory.content) {
            alert("Enter memory title and content.");
            return;
        }

        try {

            const response = await fetch(
                `${API}/api/memories`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(memory)
                }
            );

            if (!response.ok) {
                throw new Error("Memory could not be saved");
            }

            memoryForm.reset();

            await loadMemories();
            await loadAnalytics();

            alert("Memory saved successfully!");

        } catch (error) {

            console.error(error);
            alert("Unable to save memory.");

        }

    });

}


// DELETE MEMORY

async function deleteMemory(id) {

    if (!confirm("Delete this memory?")) return;

    try {

        const response = await fetch(
            `${API}/api/memories/${id}`,
            { method: "DELETE" }
        );

        if (!response.ok) {
            throw new Error("Memory deletion failed");
        }

        await loadMemories();
        await loadAnalytics();

    } catch (error) {

        console.error(error);
        alert("Unable to delete memory.");

    }

}


// ==========================================
// 6. ANALYTICS
// ==========================================

async function loadAnalytics() {

    try {

        const response = await fetch(`${API}/api/analytics`);

        if (!response.ok) {
            throw new Error("Unable to load analytics");
        }

        const data = await response.json();

        const setText = (id, value) => {
            const element = document.getElementById(id);
            if (element) element.textContent = value;
        };

        setText("analytics-total-tasks", data.total_tasks);
        setText("analytics-completed-tasks", data.completed_tasks);
        setText("analytics-pending-tasks", data.pending_tasks);
        setText("analytics-total-documents", data.total_documents);
        setText("analytics-total-memories", data.total_memories);

        const chart = document.getElementById("priority-chart");

        if (!chart) return;

        chart.innerHTML = "";

        const priorities = ["High", "Medium", "Low"];

        const colors = {
            High: "#fb7185",
            Medium: "#fbbf24",
            Low: "#34d399"
        };

        const distribution = data.priority_distribution || {};

        const total = Object.values(distribution)
            .reduce((sum, count) => sum + count, 0);

        priorities.forEach(priority => {

            const count = distribution[priority] || 0;

            const percentage = total > 0
                ? (count / total) * 100
                : 0;

            const item = document.createElement("div");
            item.style.marginBottom = "22px";

            const label = document.createElement("p");
            label.textContent =
                `${priority} Priority — ${count} tasks`;

            label.style.marginBottom = "9px";
            label.style.color = "#c5c9d8";

            const background = document.createElement("div");
            background.style.width = "100%";
            background.style.height = "11px";
            background.style.background = "#252b40";
            background.style.borderRadius = "20px";
            background.style.overflow = "hidden";

            const bar = document.createElement("div");
            bar.style.width = percentage + "%";
            bar.style.height = "100%";
            bar.style.background = colors[priority];
            bar.style.borderRadius = "20px";
            bar.style.transition = "width 0.6s ease";

            background.appendChild(bar);
            item.append(label, background);
            chart.appendChild(item);

        });

    } catch (error) {

        console.error("Analytics Error:", error);

        const chart = document.getElementById("priority-chart");

        if (chart) {
            chart.textContent =
                "Unable to load analytics. Check backend.";
        }

    }

}

// ==========================================
// 7. DASHBOARD STATISTICS
// ==========================================

function updateDashboard() {

    // Total tasks
    const total = tasks.length;

    // Completed tasks
    const completed = tasks.filter(task => task.completed).length;

    // Pending tasks
    const pending = total - completed;

    // Productivity percentage
    const percentage = total > 0
        ? Math.round((completed / total) * 100)
        : 0;

    // Update dashboard numbers
    const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    setText("total-tasks", total);
    setText("dashboard-completed", completed);
    setText("dashboard-progress-text", percentage + "%");

    // Update progress bar
    const progressBar = document.getElementById(
        "dashboard-progress-bar"
    );

    if (progressBar) {
        progressBar.style.width = percentage + "%";
    }

    // Update progress caption
    const caption = document.getElementById(
        "dashboard-progress-caption"
    );

    if (caption) {
        caption.textContent = total === 0
            ? "Start adding tasks to track your productivity."
            : `${completed} completed and ${pending} remaining. Keep going!`;
    }

    // Recent tasks
    const recentContainer = document.getElementById(
        "dashboard-recent-tasks"
    );

    if (recentContainer) {

        recentContainer.innerHTML = "";

        if (total === 0) {

            recentContainer.textContent =
                "No tasks yet. Add your first task to get started!";

        } else {

            const recentTasks = [...tasks]
                .sort((a, b) => Number(b.id) - Number(a.id))
                .slice(0, 5);

            recentTasks.forEach(task => {

                const item = document.createElement("div");
                item.className = "recent-task-item";

                const title = document.createElement("h3");
                title.textContent = task.title;

                const status = document.createElement("span");
                status.className = task.completed
                    ? "recent-status completed-status"
                    : "recent-status pending-status";

                status.textContent = task.completed
                    ? "Completed"
                    : "Pending";

                item.append(title, status);
                recentContainer.appendChild(item);

            });

        }
    }

    // Update document count
    fetch(`${API}/api/documents`)
        .then(response => {
            if (!response.ok) {
                throw new Error("Document count failed");
            }
            return response.json();
        })
        .then(documents => {
            setText("total-documents", documents.length);
        })
        .catch(error => console.error(error));

}
