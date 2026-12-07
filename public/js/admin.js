// --- Admin User Management Script ---

document.addEventListener('DOMContentLoaded', () => {
  const ui = window.UniverseUI || {};
  const esc = ui.escapeHtml || ((v) => String(v ?? ''));
  let activeRoomsCache = [];
  const podiumViewToggles = {};
  const adminUsersCache = new Map();

  if (typeof socket !== 'undefined') {
    socket.emit('join_admin_monitor');
    socket.on('admin_rooms_update', (rooms) => {
      renderAdminRooms(rooms);
    });
  }

  function renderAdminRooms(rooms) {
    activeRoomsCache = rooms || [];
    const grid = document.getElementById('admin-live-rooms-grid');
    const activeCountEl = document.getElementById('admin-active-rooms-count');
    const totalStudentsEl = document.getElementById('admin-total-students-count');

    if (!grid || !activeCountEl || !totalStudentsEl) return;

    activeCountEl.textContent = activeRoomsCache.length;
    const totalStudents = activeRoomsCache.reduce((sum, r) => sum + (r.studentCount || 0), 0);
    totalStudentsEl.textContent = totalStudents;

    if (activeRoomsCache.length === 0) {
      grid.innerHTML = `<div class="empty-rooms-light">No live quiz sessions currently running.</div>`;
      return;
    }

    grid.innerHTML = activeRoomsCache.map((room) => {
      const isEnded = room.status === 'ended';
      const topLeaderboard = room.leaderboard || [];

      if (isEnded && podiumViewToggles[room.roomId] === undefined) {
        podiumViewToggles[room.roomId] = true;
      }

      let leaderboardHtml = '';
      if (topLeaderboard.length === 0) {
        leaderboardHtml = `<div style="font-size: 12px; color: #888; font-style: italic; padding: 5px 0;">No scores yet</div>`;
      } else if (isEnded && podiumViewToggles[room.roomId]) {
        const first = topLeaderboard[0] || { name: 'N/A', score: 0, totalTime: 0 };
        const second = topLeaderboard[1] || { name: 'N/A', score: 0, totalTime: 0 };
        const third = topLeaderboard[2] || { name: 'N/A', score: 0, totalTime: 0 };

        leaderboardHtml = `
          <div style="background: linear-gradient(135deg, rgba(30, 27, 75, 0.95), rgba(15, 23, 42, 0.95)); border: 1px solid rgba(250, 204, 21, 0.4); padding: 12px; border-radius: 8px; text-align: center; color: white; margin-top: 5px;">
            <div style="font-size: 12px; font-weight: bold; color: #facc15; margin-bottom: 8px;">Quiz Winners Podium</div>
            <div style="display: flex; justify-content: center; align-items: flex-end; gap: 8px; margin-bottom: 10px;">
              <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 6px; border-radius: 6px; width: 30%;">
                <div style="font-size: 11px; font-weight: bold; color: #94a3b8;">2nd</div>
                <div style="font-size: 10px; font-weight: bold; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${esc(second.name)}</div>
                <div style="font-size: 11px; font-weight: bold; color: #4ade80;">${esc(second.score)}p</div>
              </div>
              <div style="background: linear-gradient(135deg, rgba(234, 179, 8, 0.2), rgba(168, 85, 247, 0.2)); border: 1px solid #facc15; padding: 8px; border-radius: 8px; width: 36%; transform: translateY(-4px);">
                <div style="font-size: 12px; font-weight: bold; color: #facc15;">1st</div>
                <div style="font-size: 11px; font-weight: bold; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${esc(first.name)}</div>
                <div style="font-size: 12px; font-weight: bold; color: #facc15;">${esc(first.score)}p</div>
              </div>
              <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 6px; border-radius: 6px; width: 30%;">
                <div style="font-size: 11px; font-weight: bold; color: #fb923c;">3rd</div>
                <div style="font-size: 10px; font-weight: bold; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${esc(third.name)}</div>
                <div style="font-size: 11px; font-weight: bold; color: #4ade80;">${esc(third.score)}p</div>
              </div>
            </div>
            <button type="button" onclick="toggleCardView('${esc(room.roomId)}')" style="width: 100%; padding: 5px; font-size: 11px; background: #475569; color: white; border-radius: 4px; font-weight: bold;">Close Podium & View Card</button>
          </div>
        `;
      } else if (isEnded && !podiumViewToggles[room.roomId]) {
        const winner = topLeaderboard[0];
        leaderboardHtml = `
          <div style="background: #fff; padding: 8px; border: 1px solid #eee; border-radius: 4px; margin-bottom: 5px; text-align: center;">
            <div style="font-size: 12px; font-weight: bold; color: #d97706;">Winner: ${winner ? esc(winner.name) : 'N/A'} (${winner ? esc(winner.score) : 0} pts)</div>
          </div>
          <button type="button" onclick="toggleCardView('${esc(room.roomId)}')" style="width: 100%; padding: 5px; font-size: 11px; background: #9333ea; color: white; border-radius: 4px; font-weight: bold;">View Podium</button>
        `;
      } else {
        leaderboardHtml = topLeaderboard.slice(0, 3).map((p, idx) => `
          <div style="display: flex; justify-content: space-between; font-size: 12px; padding: 3px 6px; background: rgba(255,255,255,0.03); border-radius: 4px; margin-bottom: 2px;">
            <span>#${idx + 1} ${esc(p.name)}</span>
            <strong style="color: #4ade80;">${esc(p.score)} pts</strong>
          </div>
        `).join('');
      }

      return `
        <div style="border: 1px solid #ddd; padding: 15px; border-radius: 6px; background: #fafafa; color: #1e293b;">
          <div style="display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 8px;">
            <span>Teacher: ${esc(room.teacherName)}</span>
            <span style="color: ${isEnded ? '#dc3545' : '#28a745'};">${esc((room.status || 'active').toUpperCase())}</span>
          </div>
          <div style="font-size: 13px; color: #555; margin-bottom: 10px;">
            <div>Topic: <strong>${esc(room.category)}</strong></div>
            <div>Mode: <strong>${esc(room.mode)}</strong> (${esc(room.studentCount)} students)</div>
          </div>
          <div style="margin-bottom: 10px;">
            ${leaderboardHtml}
          </div>
          <div style="display: flex; gap: 5px;">
            <button type="button" onclick="inspectRoom('${esc(room.roomId)}')" style="padding: 6px 10px; font-size: 12px; flex: 1; background: #1e293b; color: #fff;">Inspect</button>
            ${!isEnded ? `<button type="button" onclick="adminEndRoom('${esc(room.roomId)}')" style="padding: 6px 10px; font-size: 12px; background: #ffc107; color: #000;">End</button>` : ''}
            <button type="button" onclick="adminRemoveRoom('${esc(room.roomId)}')" style="padding: 6px 10px; font-size: 12px; background: #dc3545; color: #fff;">Clear</button>
          </div>
        </div>
      `;
    }).join('');

    if (ui.renderIcons) ui.renderIcons(grid);
  }

  window.toggleCardView = function (roomId) {
    podiumViewToggles[roomId] = !podiumViewToggles[roomId];
    renderAdminRooms(activeRoomsCache);
  };

  window.inspectRoom = function (roomId) {
    const room = activeRoomsCache.find((r) => r.roomId === roomId);
    if (!room) return;

    const subtitleEl = document.getElementById('modal-room-subtitle');
    if (subtitleEl) {
      subtitleEl.textContent = `Teacher: ${room.teacherName} | Room ID: ${room.roomId} (${room.category} - ${room.mode})`;
    }

    const tbody = document.getElementById('modal-leaderboard-body');
    if (tbody) {
      tbody.innerHTML = (room.leaderboard || []).length === 0
        ? `<tr><td colspan="4" class="px-4 py-6 text-center text-slate-500">No participants scored yet.</td></tr>`
        : room.leaderboard.map((p, idx) => `
            <tr>
              <td class="px-4 py-2">#${idx + 1}</td>
              <td class="px-4 py-2">${esc(p.name)}</td>
              <td class="px-4 py-2 text-right">${esc(p.score)} pts</td>
              <td class="px-4 py-2 text-right">${esc(p.totalTime || 0)}s</td>
            </tr>
          `).join('');
    }

    if (ui.openModal) {
      ui.openModal('adminLeaderboardModal');
    } else {
      const modal = document.getElementById('adminLeaderboardModal');
      if (modal) {
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
      }
    }
  };

  window.closeAdminLeaderboardModal = function () {
    if (ui.closeModal) {
      ui.closeModal('adminLeaderboardModal');
    } else {
      const modal = document.getElementById('adminLeaderboardModal');
      if (modal) {
        modal.classList.add('hidden');
        modal.style.display = 'none';
      }
    }
  };

  window.adminEndRoom = function (roomId) {
    if (confirm(`Force-end room ${roomId}?`) && typeof socket !== 'undefined') {
      socket.emit('admin_end_room', { roomId });
    }
  };

  window.adminRemoveRoom = function (roomId) {
    if (confirm(`Remove room ${roomId} from server?`) && typeof socket !== 'undefined') {
      socket.emit('admin_remove_room', { roomId });
    }
  };

  window.loadAdminUsers = async function () {
    try {
      const res = await fetch('/api/admin/users');
      const data = await res.json();
      if (data.success) {
        const tbody = document.getElementById('userTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';
        adminUsersCache.clear();

        data.users.forEach((user) => {
          const userId = String(user._id || '');
          if (userId) adminUsersCache.set(userId, user);

          const topicsStr = Array.isArray(user.assignedTopics)
            ? user.assignedTopics.join(', ')
            : (user.assignedQuiz || 'default');

          const tr = document.createElement('tr');
          tr.className = 'border-b border-white/5 hover:bg-white/5 transition-colors';
          tr.innerHTML = `
            <td class="px-4 py-3 text-xs text-slate-200">${esc(user.username)}</td>
            <td class="px-4 py-3 text-xs text-slate-300 capitalize">${esc(user.role)}</td>
            <td class="px-4 py-3 text-xs text-purple-300">${esc(topicsStr)}</td>
            <td class="px-4 py-3 text-xs text-right">
              <button type="button" class="admin-edit-user-btn px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30">Edit</button>
              <button type="button" class="admin-del-user-btn px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">Delete</button>
            </td>
          `;

          const editBtn = tr.querySelector('.admin-edit-user-btn');
          if (editBtn) {
            editBtn.addEventListener('click', () => {
              openEditModal(userId, user.username, user.role, user.assignedTopics || []);
            });
          }

          const delBtn = tr.querySelector('.admin-del-user-btn');
          if (delBtn) {
            delBtn.addEventListener('click', () => {
              deleteUser(userId);
            });
          }

          tbody.appendChild(tr);
        });

        if (ui.renderIcons) ui.renderIcons(tbody);
      }
    } catch (err) {
      console.error('Failed to load users:', err);
    }
  };

  const createUserForm = document.getElementById('createUserForm');
  if (createUserForm) {
    createUserForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('new-username').value.trim();
      const password = document.getElementById('new-password').value.trim();
      const role = document.getElementById('new-role').value;
      const checkedBoxes = document.querySelectorAll('input[name="selectedTopics"]:checked');
      const assignedTopics = Array.from(checkedBoxes).map((cb) => cb.value);

      if (assignedTopics.length === 0) {
        alert('Please select at least one topic for the user.');
        return;
      }

      try {
        const res = await fetch('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, role, assignedTopics })
        });
        const data = await res.json();
        if (data.success) {
          alert('User created successfully!');
          createUserForm.reset();
          document.querySelectorAll('input[name="selectedTopics"]').forEach((cb) => { cb.checked = false; });
          loadAdminUsers();
        } else {
          alert(data.message);
        }
      } catch (err) {
        alert('Error creating user.');
      }
    });
  }

  window.deleteUser = async function (id) {
    if (!id || !confirm('Are you sure you want to delete this user?')) return;
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        loadAdminUsers();
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert('Error deleting user.');
    }
  };

  window.openEditModal = function (id, username, role, assignedTopics) {
    const cached = adminUsersCache.get(String(id)) || {};
    document.getElementById('edit-user-id').value = id;
    document.getElementById('edit-username').value = username ?? cached.username ?? '';
    document.getElementById('edit-password').value = '';
    document.getElementById('edit-role').value = role ?? cached.role ?? 'user';

    const topicsList = Array.isArray(assignedTopics)
      ? assignedTopics
      : (Array.isArray(cached.assignedTopics) ? cached.assignedTopics : []);

    const editCheckboxes = document.querySelectorAll('input[name="editSelectedTopics"]');
    editCheckboxes.forEach((cb) => {
      cb.checked = topicsList.includes(cb.value);
    });

    if (ui.openModal) ui.openModal('editModal');
    else document.getElementById('editModal').classList.remove('hidden');
  };

  window.closeEditModal = function () {
    if (ui.closeModal) ui.closeModal('editModal');
    else document.getElementById('editModal').classList.add('hidden');
  };

  const editUserForm = document.getElementById('editUserForm');
  if (editUserForm) {
    editUserForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('edit-user-id').value;
      const username = document.getElementById('edit-username').value.trim();
      const password = document.getElementById('edit-password').value.trim();
      const role = document.getElementById('edit-role').value;
      const checkedBoxes = document.querySelectorAll('input[name="editSelectedTopics"]:checked');
      const assignedTopics = Array.from(checkedBoxes).map((cb) => cb.value);

      if (assignedTopics.length === 0) {
        alert('Please select at least one topic for the user.');
        return;
      }

      try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, role, assignedTopics })
        });
        const data = await res.json();
        if (data.success) {
          alert('User updated successfully!');
          closeEditModal();
          loadAdminUsers();
        } else {
          alert(data.message);
        }
      } catch (err) {
        alert('Error updating user.');
      }
    });
  }
});
