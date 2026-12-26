// public/js/chat.js

let chatMessages = [];
let selectedGroup = null;
let selectedGroupIsAdmin = false;

function updateMakeAdminButtonVisibility() {
    document.getElementById('make-admin-btn').hidden = !selectedGroupIsAdmin;
}

// Initialize Socket.IO client using the token from localStorage & passing it in auth obj.
const socket = io('http://localhost:3000', {
    auth: { token: localStorage.getItem('token') }
});

// Automatically attach the JWT token to every Axios request.
axios.interceptors.request.use(config => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Save the last 10 messages for a group in localStorage.
function saveMessagesToLocalStorage(messages, groupId) {
    const recentMessages = messages.slice(-10);
    localStorage.setItem(`chatMessages_${groupId}`, JSON.stringify(recentMessages));
}

// Load messages from localStorage.
function loadMessagesFromLocalStorage(groupId) {
    const stored = localStorage.getItem(`chatMessages_${groupId}`);
    return stored ? JSON.parse(stored) : [];
}

// Fetch groups the user belongs to.
async function fetchGroups() {
    try {
        // 1. Fetch your groups from the server
        const response = await axios.get('http://localhost:3000/group');
        const groups = response.data;
        //[
        // {
        //   "id": 1,
        //   "name": "Project Discussion",
        //   "groupMember": {
        //     "isAdmin": true   }
        //  }....
        // ]

        // 2. Reset the <select> and add the “Select a Group” placeholder
        const groupSelect = document.getElementById('group-select');
        groupSelect.innerHTML = `<option value="">Select a Group</option>`;

        // 3. For each group, create an <option> with its id, name, and admin flag
        groups.forEach(group => {
            const option = document.createElement('option');
            option.value = group.id;
            option.textContent = group.name;
            // Store whether the current user is admin in that group
            option.dataset.isAdmin = group.groupMember?.isAdmin || false;
            groupSelect.appendChild(option);
        });

        // <div class="group-selector">
        //     <select id="group-select" onchange="fetchGroupMessages()">
        //         <option value="">Select a Group</option>
        //         <option value="1" data-is-admin="true">Project Alpha</option>
        //         <option value="2" data-is-admin="false">General Discussion</option>
        //     </select>
        //     <button onclick="createGroup()">Create Group</button>
        // </div>


        // 4. See if the user had a “lastSelectedGroup” in localStorage
        const lastSelectedGroup = localStorage.getItem('selectedGroup');
        //    If it still exists in this fresh list, re‑select it…
        if (lastSelectedGroup && groups.some(g => g.id == lastSelectedGroup)) {
            groupSelect.value = lastSelectedGroup;
            selectedGroup = parseInt(lastSelectedGroup, 10);
            //     And restore its isAdmin flag
            const selectedOption = groupSelect.querySelector(
                `option[value="${lastSelectedGroup}"]`
            );
            selectedGroupIsAdmin = selectedOption.dataset.isAdmin === 'true';//checking
            updateMakeAdminButtonVisibility();
            //    Finally, load that group’s messages
            await fetchGroupMessages();
        } else {
            //    Otherwise, clear any stale selection
            localStorage.removeItem('selectedGroup');
            selectedGroup = null;
            selectedGroupIsAdmin = false;
            updateMakeAdminButtonVisibility();
        }

    } catch (err) {
        console.error('Error fetching groups:', err);
    }
}

// Fetch messages for the currently selected group.
async function fetchGroupMessages() {
    try {
        // 1. Read the selected group ID from the dropdown
        const groupId = document.getElementById('group-select').value;
        if (!groupId) return;                 // No group → nothing to fetch

        // 2. Update globals and localStorage
        selectedGroup = parseInt(groupId, 10);
        localStorage.setItem('selectedGroup', selectedGroup);
        const selectedOption = document.querySelector(
            `#group-select option[value="${groupId}"]`
        );
        selectedGroupIsAdmin = selectedOption.dataset.isAdmin === 'true';
        updateMakeAdminButtonVisibility();


        socket.emit('join-group', String(selectedGroup));

        // 4. Fetch the past messages for that group
        const response = await axios.get(
            `http://localhost:3000/group/${selectedGroup}/messages`
        );
        // 5. Normalize each message into our client‐side format,,  //array of obj
        const messages = response.data.map(msg => ({
            id: msg.id,
            message: msg.message,
            user: msg.user?.name || 'Unknown',
            userId: msg.userId,
            createdAt: msg.createdAt,
            fileUrl: msg.fileUrl
        }));

        // 6. Store them in the global array, cache the last 10, and render
        chatMessages = messages;
        saveMessagesToLocalStorage(chatMessages, groupId);
        displayChat();

    } catch (err) {
        console.error('Error fetching group messages:', err);
    }
}

// Render chat messages on screen.
function displayChat() {
    // A. Get and clear the container
    const messagesContainer = document.getElementById('messages');
    messagesContainer.innerHTML = '';
    // B. Figure out the current user’s numeric ID
    const currentUserId = localStorage.getItem('userId')
        ? parseInt(localStorage.getItem('userId'), 10)
        : null;

    // <div class="chat-message my-message">  Example 1: A message from the current user
    //     <div class="message-user">Subhrajit</div>
    //     <div>Hello world!</div>
    //     <div class="message-time">10:45:15 AM</div>
    // </div>

    // <div class="chat-message other-message"> Example 2: A message from another user with an image
    //     <div class="message-user">Alice</div>
    //     <div>Here is the new logo design.</div>
    //     <div><img src="https://your-bucket.s3.amazonaws.com/logo.png" alt="Image" style="max-width:200px;"></div>
    //     <div class="message-time">10:46:02 AM</div>
    // </div>

    // <div class="chat-message other-message">  Example 3: A message from another user with a non-image file
    //     <div class="message-user">Bob</div>
    //     <div>Please review this document.</div>
    //     <div><a href="https://your-bucket.s3.amazonaws.com/report.pdf" target="_blank">Download File</a></div>
    //     <div class="message-time">10:47:30 AM</div>
    // </div>

    // C. Loop through each message and build its HTML
    chatMessages.forEach(msg => {
        const messageDiv = document.createElement('div');
        const isCurrentUser = msg.userId === currentUserId;
        messageDiv.className = `chat-message ${isCurrentUser ? 'my-message' : 'other-message'}`;
        let html = `<div class="message-user">${msg.user || 'Unknown'}</div>`;
        if (msg.message) { html += `<div>${msg.message}</div>`; }
        if (msg.fileUrl) {
            if (/\.(jpg|jpeg|png|gif)(\?.*)?$/i.test(msg.fileUrl)) {
                html += `<div><img src="${msg.fileUrl}" alt="Image" style="max-width:200px;"></div>`;
            } else {
                html += `<div><a href="${msg.fileUrl}" target="_blank">Download File</a></div>`;
            }
        }
        html += `<div class="message-time">${new Date(msg.createdAt).toLocaleTimeString()}</div>`;
        messageDiv.innerHTML = html;
        messagesContainer.appendChild(messageDiv);
    });
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Send a message or file to the group.
async function sendChat(event) {
    event.preventDefault();
    const chatInput = document.getElementById('chat-input');
    const fileInput = document.getElementById('file-input');
    const message = chatInput.value.trim();
    const file = fileInput.files[0];
    if (!selectedGroup) {
        alert('Please select a group first.');
        return;
    }
    if (!message && !file) {
        alert("Please type a message or select a file");
        return;
    }
    try {
        if (file) {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('caption', message);
            await axios.post(`http://localhost:3000/group/${selectedGroup}/upload`, formData);
        } else {
            await axios.post(`http://localhost:3000/group/${selectedGroup}/message`, { message });
        }
    } catch (err) {
        console.error('Error sending message/file:', err);
        alert('Error sending message/file');
    } finally {
        chatInput.value = '';
        fileInput.value = '';
    }
}

// Create a new group.
async function createGroup() {
    try {
        const groupName = prompt('Enter group name:');
        if (!groupName) return;
        const response = await axios.post('http://localhost:3000/group', { name: groupName });
        alert(`Group "${response.data.group.name}" created successfully!`);
        fetchGroups();
    } catch (err) {
        console.error('Error creating group:', err);
    }
}

// Add a user by mobile number.
async function addUserByMobile() {
    try {
        if (!selectedGroupIsAdmin) {
            alert("You are not an admin in this group. You cannot add a user.");
            return;
        }
        const mobile = prompt('Enter the mobile number of the user to add:');
        if (!mobile) return;
        await axios.post(`http://localhost:3000/group/${selectedGroup}/add`, { mobile });
        alert('User added to group');
        fetchGroups();
    } catch (err) {
        if (err.response && err.response.data && err.response.data.message) {
            alert(err.response.data.message);
        } else {
            alert('Error adding user');
        }
        console.error('Error adding user:', err);
    }
}

// Make a user admin by mobile number.
async function makeUserAdmin() {
    try {
        if (!selectedGroupIsAdmin) {
            alert("You are not an admin in this group. You cannot make another user admin.");
            return;
        }
        const mobile = prompt('Enter the mobile number of the user to make admin:');
        if (!mobile) return;
        await axios.post(`http://localhost:3000/group/${selectedGroup}/makeAdmin`, { mobile });
        alert('User made admin');
        fetchGroups();
    } catch (err) {
        if (err.response && err.response.data && err.response.data.message) {
            alert(err.response.data.message);
        } else {
            alert('Error making user admin');
        }
        console.error('Error making user admin:', err);
    }
}

// Remove a user by mobile number.
async function removeUserFromGroup() {
    try {
        if (!selectedGroupIsAdmin) {
            alert("You are not an admin in this group. You cannot remove a user.");
            return;
        }
        const mobile = prompt('Enter the mobile number of the user to remove:');
        if (!mobile) return;
        await axios.post(`http://localhost:3000/group/${selectedGroup}/remove`, { mobile });
        alert('User removed from group');
        fetchGroups();
    } catch (err) {
        if (err.response && err.response.data && err.response.data.message) {
            alert(err.response.data.message);
        } else {
            alert('Error removing user');
        }
        console.error('Error removing user:', err);
    }
}

// --- SOCKET EVENT HANDLERS ---

// When a new group message is received.
socket.on('new-group-message', (newMsg) => {
    if (String(newMsg.groupId) === String(selectedGroup)) {
        chatMessages.push({
            id: newMsg.id,
            message: newMsg.message,
            user: newMsg.user?.name || 'Unknown',
            userId: newMsg.userId,
            createdAt: newMsg.createdAt,
            fileUrl: newMsg.fileUrl || null
        });
        saveMessagesToLocalStorage(chatMessages, selectedGroup);
        displayChat();
    }
});

// When the user is removed from a group.
socket.on('removed-from-group', (data) => {
    if (String(selectedGroup) === String(data.groupId)) {
        alert(data.message);
        const groupSelect = document.getElementById('group-select');
        const option = groupSelect.querySelector(`option[value="${data.groupId}"]`);
        if (option) option.remove();
        if (localStorage.getItem('selectedGroup') == data.groupId) {
            localStorage.removeItem('selectedGroup');
            selectedGroup = null;
            chatMessages = [];
            displayChat();
        }
    } else {
        alert(`You have been removed from group ${data.groupId}`);
    }
});

// When the user is added to a group.
socket.on('added-to-group', (data) => {
    alert(data.message);
    fetchGroups();
});

// When a user is made admin.
socket.on('updated-group-admin', (data) => {
    alert(data.message);
    fetchGroups();
});

// When group membership updates.
socket.on('group-members-updated', (data) => {
    fetchGroups();
});

// Listen for changes in the group selector.
document.getElementById('group-select').addEventListener('change', async () => {
    const groupId = document.getElementById('group-select').value;
    if (groupId) {
        selectedGroup = parseInt(groupId, 10);
        const selectedOption = document.querySelector(`#group-select option[value="${groupId}"]`);
        selectedGroupIsAdmin = selectedOption ? selectedOption.dataset.isAdmin === 'true' : false;
        localStorage.setItem('selectedGroup', selectedGroup);
        await fetchGroupMessages();
    } else {
        selectedGroup = null;
        selectedGroupIsAdmin = false;
        updateMakeAdminButtonVisibility();
    }
});

// On window load, fetch the groups.
window.onload = async () => {
    await fetchGroups();
};
