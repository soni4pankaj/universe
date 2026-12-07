// --- Teacher Dashboard & Socket Room Management Script ---

const teacherQuestionsCache = new Map();

function renderTeacherIcons(root = document) {
  if (window.UniverseUI && typeof window.UniverseUI.renderIcons === 'function') {
    window.UniverseUI.renderIcons(root);
  }
}

function escapeTeacherHtml(value) {
  if (window.UniverseUI && typeof window.UniverseUI.escapeHtml === 'function') {
    return window.UniverseUI.escapeHtml(value);
  }
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStoredUser() {
  if (window.UniverseUI && typeof window.UniverseUI.getCurrentUser === 'function') {
    return window.UniverseUI.getCurrentUser() || {};
  }
  try {
    return JSON.parse(localStorage.getItem('currentUser') || '{}');
  } catch (_) {
    return {};
  }
}

function showTeacherNotice(message) {
  const alertBox = document.getElementById('teacher-alert-msg');
  if (alertBox) {
    alertBox.textContent = message;
    alertBox.classList.remove('hidden');
  }
  alert(message);
}

function clearTeacherNotice() {
  const alertBox = document.getElementById('teacher-alert-msg');
  if (alertBox) {
    alertBox.textContent = '';
    alertBox.classList.add('hidden');
  }
}

async function topicHasQuestions(topic) {
  if (!topic || topic === 'default') return false;
  const res = await fetch(`/api/topics/${encodeURIComponent(topic)}/questions`);
  if (!res.ok) return false;
  const data = await res.json();
  const questions = Array.isArray(data?.questions) ? data.questions : [];
  return Boolean(data?.success) && questions.length > 0;
}

// Global Teacher Dashboard Initialization (Restricted to assigned topics only)
window.initTeacherDashboard = function (user) {
  const activeUser = user && Object.keys(user).length > 0 ? user : getStoredUser();
  const topics = activeUser && Array.isArray(activeUser.assignedTopics) && activeUser.assignedTopics.length > 0
    ? activeUser.assignedTopics
    : ['default'];

  // 1. Populate Quiz Room Topic Select
  const topicSelect = document.getElementById('teacher-topic-select');
  if (topicSelect) {
    topicSelect.innerHTML = '';
    topics.forEach((topic) => {
      const opt = document.createElement('option');
      opt.value = topic;
      opt.textContent = topic;
      topicSelect.appendChild(opt);
    });
  }

  // 2. Populate Question Manager Topic Select
  const manageTopicSelect = document.getElementById('teacher-manage-topic-select');
  if (manageTopicSelect) {
    manageTopicSelect.innerHTML = '';
    topics.forEach((topic) => {
      const opt = document.createElement('option');
      opt.value = topic;
      opt.textContent = topic;
      manageTopicSelect.appendChild(opt);
    });
  }

  // 3. Update the chapter modal topic selector if present
  const modalChapterTopic = document.getElementById('modal-chapter-topic');
  if (modalChapterTopic) {
    modalChapterTopic.innerHTML = '';
    topics.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t;
      opt.textContent = t;
      modalChapterTopic.appendChild(opt);
    });
  }

  // 4. Restrict question modal topic dropdown as well
  const modalQuestionTopic = document.getElementById('modal-question-topic');
  if (modalQuestionTopic) {
    modalQuestionTopic.innerHTML = '';
    topics.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t;
      opt.textContent = t;
      modalQuestionTopic.appendChild(opt);
    });
  }

  renderTeacherIcons(document);
};

document.addEventListener('DOMContentLoaded', () => {
  const currentUser = getStoredUser();
  if (currentUser && currentUser.username) {
    const headerName = document.getElementById('header-user-name');
    if (headerName) headerName.textContent = currentUser.username;
    window.initTeacherDashboard(currentUser);
  }

  const createRoomBtn = document.getElementById('create-room-btn');
  if (createRoomBtn) {
    const newBtn = createRoomBtn.cloneNode(true);
    createRoomBtn.parentNode.replaceChild(newBtn, createRoomBtn);

    newBtn.addEventListener('click', async () => {
      clearTeacherNotice();

      const topicSelect = document.getElementById('teacher-topic-select');
      const modeSelect = document.getElementById('teacher-mode-select');
      const selectedTopic = topicSelect ? topicSelect.value : '';
      const selectedMode = modeSelect ? modeSelect.value : 'rapid';

      const lobbyCard = document.getElementById('teacher-lobby-card');
      const qrSection = document.getElementById('qr-code-section');
      const startBtn = document.getElementById('start-quiz-session-btn');
      const qrImg = document.getElementById('lobby-qr-img');
      const countEl = document.getElementById('lobby-student-count');
      const listEl = document.getElementById('lobby-student-list');

      if (!selectedTopic || selectedTopic === 'default') {
        if (lobbyCard) lobbyCard.classList.add('hidden');
        showTeacherNotice('Please select a valid assigned topic before generating the QR code.');
        return;
      }

      newBtn.disabled = true;
      const originalText = newBtn.textContent;
      newBtn.textContent = 'Checking MCQs...';

      try {
        const hasMcqs = await topicHasQuestions(selectedTopic);
        if (!hasMcqs) {
          if (lobbyCard) lobbyCard.classList.add('hidden');
          showTeacherNotice(`MCQ is not available for "${selectedTopic}". Please add MCQ before generating the QR.`);
          return;
        }

        window.currentRoomId = 'room_' + Math.random().toString(36).substring(2, 8);

        if (lobbyCard) lobbyCard.classList.remove('hidden');
        if (qrSection) qrSection.classList.remove('hidden');
        if (startBtn) startBtn.classList.remove('hidden');
        if (qrImg) qrImg.src = '';
        if (countEl) countEl.textContent = '0';
        if (listEl) listEl.innerHTML = '';

        if (typeof socket === 'undefined' && typeof io !== 'undefined') {
          window.socket = io();
        }

        const activeSocket = typeof socket !== 'undefined' ? socket : window.socket;
        const user = getStoredUser();
        const teacherUsername = user.username || 'Teacher';

        if (activeSocket) {
          activeSocket.emit('create_teacher_room', {
            roomId: window.currentRoomId,
            category: selectedTopic,
            mode: selectedMode,
            teacherName: teacherUsername
          });
        }
      } catch (err) {
        console.error('Error verifying topic MCQs:', err);
        if (lobbyCard) lobbyCard.classList.add('hidden');
        showTeacherNotice('Unable to verify MCQs for this topic right now. Please try again.');
      } finally {
        newBtn.disabled = false;
        newBtn.textContent = originalText;
      }
    });
  }

  // Question Manager Controls Binding
  const showQuestionsBtn = document.getElementById('teacher-show-questions-btn');
  if (showQuestionsBtn) {
    showQuestionsBtn.onclick = () => {
      const manageTopicSelect = document.getElementById('teacher-manage-topic-select');
      const topic = manageTopicSelect ? manageTopicSelect.value : 'default';
      loadQuestionsForTopic(topic);
    };
  }

  const openAddBtn = document.getElementById('teacher-open-add-modal-btn');
  if (openAddBtn) {
    openAddBtn.onclick = () => {
      openQuestionModal();
    };
  }

  // Inject Bulk Upload UI cleanly if not already present in the DOM
  const headings = Array.from(document.querySelectorAll('h2'));
  const managerHeading = headings.find((h) => h.textContent.includes('Topic Question Bank Manager'));
  const questionManagerCard = managerHeading ? managerHeading.closest('.bg-slate-900\\/40') : null;

  if (questionManagerCard && !document.getElementById('bulk-upload-container')) {
    const bulkDiv = document.createElement('div');
    bulkDiv.id = 'bulk-upload-container';
    bulkDiv.className = 'p-4 rounded-2xl bg-slate-950/40 border border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 mt-4';
    bulkDiv.innerHTML = `
      <div>
        <h3 class="text-xs font-semibold text-white flex items-center gap-1.5">
          <span>Bulk Upload Questions (Excel .xlsx)</span>
        </h3>
        <p class="text-[10px] text-slate-400 mt-0.5">Columns required: <code class="text-purple-300">question, option1, option2, option3, option4, answer (0-3)</code></p>
      </div>
      <div class="flex items-center gap-2 w-full md:w-auto">
        <input type="file" id="bulk-file-input" accept=".xlsx, .xls" class="text-xs text-slate-400" />
        <button id="upload-bulk-btn" type="button" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-600/30 transition-all">
          Upload Excel
        </button>
      </div>
    `;

    const tableWrapper = questionManagerCard.querySelector('.rounded-2xl.border');
    if (tableWrapper) {
      questionManagerCard.insertBefore(bulkDiv, tableWrapper);
    } else {
      questionManagerCard.appendChild(bulkDiv);
    }

    document.getElementById('upload-bulk-btn').addEventListener('click', async () => {
      const fileInput = document.getElementById('bulk-file-input');
      const manageTopicSelect = document.getElementById('teacher-manage-topic-select');
      const topic = manageTopicSelect ? manageTopicSelect.value : 'default';

      if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        alert('Please select an Excel (.xlsx) file first!');
        return;
      }

      const formData = new FormData();
      formData.append('file', fileInput.files[0]);

      try {
        const res = await fetch(`/api/topics/${encodeURIComponent(topic)}/bulk-upload`, {
          method: 'POST',
          body: formData
        });
        const data = await res.json();

        if (data.success) {
          alert(data.message);
          fileInput.value = '';
          loadQuestionsForTopic(topic);
        } else {
          alert(data.message || 'Upload failed');
        }
      } catch (err) {
        alert('Error uploading file.');
      }
    });
  }

  // Socket listeners for teacher room & lobby updates
  const activeSocket = typeof socket !== 'undefined' ? socket : window.socket;
  if (activeSocket) {
    window.latestLeaderboard = [];

    activeSocket.on('room_ready', ({ qrCode, joinUrl }) => {
      const qrImg = document.getElementById('lobby-qr-img');
      const lobbyCard = document.getElementById('teacher-lobby-card');
      const urlInput = document.getElementById('lobby-join-url-input');
      const copyBtn = document.getElementById('copy-join-url-btn');

      if (qrImg) qrImg.src = qrCode;
      if (urlInput && joinUrl) urlInput.value = joinUrl;
      if (lobbyCard) lobbyCard.classList.remove('hidden');

      if (copyBtn && urlInput) {
        copyBtn.onclick = async () => {
          const copied = window.UniverseUI && typeof window.UniverseUI.copyText === 'function'
            ? await window.UniverseUI.copyText(urlInput.value)
            : false;

          if (copied) {
            copyBtn.textContent = 'Copied!';
            setTimeout(() => {
              copyBtn.textContent = 'Copy';
            }, 2000);
          }
        };
      }
    });

    activeSocket.on('lobby_update', ({ players }) => {
      const countEl = document.getElementById('lobby-student-count');
      if (countEl) countEl.textContent = players.length;

      const list = document.getElementById('lobby-student-list');
      if (list) {
        list.innerHTML = '';
        const sortedPlayers = [...players].sort((a, b) => (b.score || 0) - (a.score || 0));
        sortedPlayers.forEach((p, index) => {
          let rankBadge = `#${index + 1}`;
          if (index === 0) rankBadge = '1st';
          if (index === 1) rankBadge = '2nd';
          if (index === 2) rankBadge = '3rd';

          list.innerHTML += `
            <li class="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-200">
              <div class="flex items-center gap-2">
                <span class="font-bold text-xs px-1.5 py-0.5 rounded bg-purple-500/20 text-amber-300">${escapeTeacherHtml(rankBadge)}</span>
                <span class="font-semibold">#${index + 1} ${escapeTeacherHtml(p.name)}</span>
              </div>
              <span class="font-bold text-white">${escapeTeacherHtml(p.score || 0)} pts</span>
            </li>
          `;
        });
      }
    });

    activeSocket.on('teacher_leaderboard_update', (leaderboard) => {
      window.latestLeaderboard = leaderboard;
      const countEl = document.getElementById('lobby-student-count');
      if (countEl) countEl.textContent = leaderboard.length;

      const list = document.getElementById('lobby-student-list');
      if (list) {
        list.innerHTML = '';
        const sortedPlayers = [...leaderboard].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          return (a.totalTime || 0) - (b.totalTime || 0);
        });

        sortedPlayers.forEach((p, index) => {
          let rankBadge = `#${index + 1}`;
          if (index === 0) rankBadge = '1st';
          if (index === 1) rankBadge = '2nd';
          if (index === 2) rankBadge = '3rd';

          list.innerHTML += `
            <li class="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-200 mb-1">
              <div class="flex items-center gap-2">
                <span class="font-bold text-xs px-1.5 py-0.5 rounded bg-purple-500/20 text-amber-300">${escapeTeacherHtml(rankBadge)}</span>
                <span class="font-semibold text-white">${escapeTeacherHtml(p.name)}</span>
              </div>
              <div class="text-right">
                <span class="font-bold text-emerald-400">${escapeTeacherHtml(p.score)} pts</span>
                <span class="text-[11px] text-slate-400 block">(${escapeTeacherHtml(p.totalTime || 0)}s)</span>
              </div>
            </li>
          `;
        });
      }
    });

    activeSocket.on('quiz_ended', () => {
      if (window.latestLeaderboard && window.latestLeaderboard.length > 0) {
        showTeacherPodiumModal(window.latestLeaderboard);
      }
    });
  }

  const startQuizSessionBtn = document.getElementById('start-quiz-session-btn');
  if (startQuizSessionBtn) {
    startQuizSessionBtn.addEventListener('click', () => {
      const activeSocket = typeof socket !== 'undefined' ? socket : window.socket;
      if (window.currentRoomId && activeSocket) {
        activeSocket.emit('start_teacher_quiz', window.currentRoomId);

        const qrSection = document.getElementById('qr-code-section');
        if (qrSection) qrSection.classList.add('hidden');

        startQuizSessionBtn.classList.add('hidden');
      }
    });
  }

  // Handle Question Form Submit (Add or Update)
  const questionForm = document.getElementById('questionForm');
  if (questionForm) {
    questionForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('edit-question-id').value;
      const topicSelect = document.getElementById('modal-question-topic');
      const topic = topicSelect
        ? topicSelect.value
        : (document.getElementById('teacher-manage-topic-select')?.value || 'default');
      const chapterSelect = document.getElementById('modal-question-chapter');
      const chapterId = chapterSelect ? (chapterSelect.value || null) : null;

      const questionText = document.getElementById('modal-question-text').value;
      const options = [
        document.getElementById('modal-option-0').value,
        document.getElementById('modal-option-1').value,
        document.getElementById('modal-option-2').value,
        document.getElementById('modal-option-3').value
      ];
      const answer = parseInt(document.getElementById('modal-correct-answer').value, 10);

      const payload = { question: questionText, options, answer, category: topic, chapterId };

      try {
        const url = id ? `/api/questions/${encodeURIComponent(id)}` : `/api/topics/${encodeURIComponent(topic)}/questions`;
        const method = id ? 'PUT' : 'POST';

        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (data.success) {
          closeQuestionModal();
          loadQuestionsForTopic(topic);
        } else {
          alert(data.message || 'Operation failed');
        }
      } catch (err) {
        alert('Error saving question');
      }
    });
  }

  const modeSelect = document.getElementById('teacher-mode-select');
  const chapterContainer = document.getElementById('chapter-select-container');
  const topicSelect = document.getElementById('teacher-topic-select');

  if (modeSelect) {
    modeSelect.addEventListener('change', (e) => {
      const isChapterMode = e.target.value.startsWith('chapter_');
      if (chapterContainer) {
        chapterContainer.classList.toggle('hidden', !isChapterMode);
      }
      if (isChapterMode && topicSelect && typeof updateChapterDropdownForSession === 'function') {
        updateChapterDropdownForSession(topicSelect.value);
      }
    });
  }

  if (topicSelect) {
    topicSelect.addEventListener('change', (e) => {
      clearTeacherNotice();
      if (modeSelect && modeSelect.value.startsWith('chapter_') && typeof updateChapterDropdownForSession === 'function') {
        updateChapterDropdownForSession(e.target.value);
      }
    });
  }

  const openChapterBtn = document.getElementById('open-add-chapter-modal-btn');
  if (openChapterBtn) {
    openChapterBtn.onclick = () => {
      const editChapterId = document.getElementById('edit-chapter-id');
      const chapterForm = document.getElementById('chapterForm');
      const chapterModal = document.getElementById('chapterModal');
      if (editChapterId) editChapterId.value = '';
      if (chapterForm) chapterForm.reset();

      const titleEl = document.getElementById('chapter-modal-title');
      if (titleEl) titleEl.textContent = 'Add Chapter';

      const user = getStoredUser();
      const topics = user.assignedTopics || ['default'];
      const modalTopicSelect = document.getElementById('modal-chapter-topic');
      if (modalTopicSelect) {
        modalTopicSelect.innerHTML = '';
        topics.forEach((t) => {
          const opt = document.createElement('option');
          opt.value = t;
          opt.textContent = t;
          modalTopicSelect.appendChild(opt);
        });
      }

      if (chapterModal) chapterModal.classList.remove('hidden');
    };
  }

  const chapterForm = document.getElementById('chapterForm');
  if (chapterForm) {
    chapterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const chapterId = document.getElementById('edit-chapter-id').value;
      const title = document.getElementById('modal-chapter-title').value;
      const topic = document.getElementById('modal-chapter-topic').value;
      const content = document.getElementById('modal-chapter-content').value;

      const url = chapterId ? `/api/chapters/${encodeURIComponent(chapterId)}` : '/api/chapters';
      const method = chapterId ? 'PUT' : 'POST';

      try {
        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, topic, content })
        });
        const data = await res.json();

        if (data.success) {
          document.getElementById('chapterModal').classList.add('hidden');
          if (typeof loadChapters === 'function') loadChapters();
        } else {
          alert(data.message || 'Error saving chapter');
        }
      } catch (err) {
        alert('Failed to save chapter');
      }
    });
  }

  renderTeacherIcons(document);
});

async function loadQuestionsForTopic(topic) {
  const tbody = document.getElementById('teacher-questions-table-body');
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="4" class="px-4 py-6 text-center text-xs text-slate-400">Loading questions...</td></tr>`;

  try {
    const res = await fetch(`/api/topics/${encodeURIComponent(topic)}/questions`);
    const data = await res.json();

    if (data.success && data.questions.length > 0) {
      tbody.innerHTML = '';
      teacherQuestionsCache.clear();

      data.questions.forEach((q) => {
        const qId = String(q._id || q.id || '');
        if (qId) teacherQuestionsCache.set(qId, q);

        const correctIdx = q.answer !== undefined ? q.answer : q.correctAnswer;
        const optionsList = Array.isArray(q.options) ? q.options : [];
        const optionsHtml = optionsList
          .map((opt, idx) => {
            const cls = idx === correctIdx ? 'text-emerald-300 font-bold' : 'text-slate-300';
            return `<span class="${cls}">${idx + 1}. ${escapeTeacherHtml(opt)}</span>`;
          })
          .join('<br>');

        const tr = document.createElement('tr');
        tr.className = 'border-b border-white/5 hover:bg-white/5 transition-colors';
        tr.innerHTML = `
          <td class="px-4 py-3 text-xs text-slate-200 font-medium">${escapeTeacherHtml(q.question || q.questionText)}</td>
          <td class="px-4 py-3 text-xs">${optionsHtml}</td>
          <td class="px-4 py-3 text-xs text-emerald-300 font-semibold">Option ${Number(correctIdx) + 1}</td>
          <td class="px-4 py-3 text-xs text-right">
            <button type="button" class="edit-q-btn px-2.5 py-1.5 rounded-lg bg-purple-500/20 text-purple-300">Edit</button>
            <button type="button" class="del-q-btn px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-400">Delete</button>
          </td>
        `;

        const editBtn = tr.querySelector('.edit-q-btn');
        if (editBtn) {
          editBtn.addEventListener('click', () => editQuestion(qId));
        }

        const delBtn = tr.querySelector('.del-q-btn');
        if (delBtn) {
          delBtn.addEventListener('click', () => deleteQuestion(qId));
        }

        tbody.appendChild(tr);
      });

      renderTeacherIcons(tbody);
    } else {
      tbody.innerHTML = `<tr><td colspan="4" class="px-4 py-6 text-center text-xs text-slate-500">No questions found for this topic. Click "Add Question" to create one.</td></tr>`;
    }
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" class="px-4 py-6 text-center text-xs text-rose-400">Failed to load questions.</td></tr>`;
  }
}

async function openQuestionModal(question = null) {
  const modal = document.getElementById('questionModal');
  const title = document.getElementById('question-modal-title');
  document.getElementById('edit-question-id').value = question ? (question._id || question.id) : '';

  const currentUser = getStoredUser();
  const topics = Array.isArray(currentUser.assignedTopics) && currentUser.assignedTopics.length > 0
    ? currentUser.assignedTopics
    : ['default'];
  const currentManageTopic = document.getElementById('teacher-manage-topic-select')?.value || topics[0];

  const topicSelect = document.getElementById('modal-question-topic');
  if (topicSelect) {
    topicSelect.innerHTML = '';
    topics.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t;
      opt.textContent = t;
      if (t === (question?.category || currentManageTopic)) opt.selected = true;
      topicSelect.appendChild(opt);
    });
    topicSelect.onchange = (e) => updateChapterDropdownForModal(e.target.value);
  }

  await updateChapterDropdownForModal(topicSelect?.value, question?.chapterId);

  document.getElementById('modal-question-text').value = question ? (question.question || question.questionText || '') : '';
  for (let i = 0; i < 4; i++) {
    document.getElementById(`modal-option-${i}`).value = question && Array.isArray(question.options) ? (question.options[i] || '') : '';
  }
  document.getElementById('modal-correct-answer').value = question
    ? String(question.answer !== undefined ? question.answer : (question.correctAnswer ?? 0))
    : '0';

  if (title) title.textContent = question ? 'Edit Question' : 'Add New Question';
  if (window.UniverseUI && typeof window.UniverseUI.openModal === 'function') {
    window.UniverseUI.openModal(modal);
  } else if (modal) {
    modal.classList.remove('hidden');
  }
}

async function updateChapterDropdownForModal(topic, selectedChapterId = '') {
  const chapterSelect = document.getElementById('modal-question-chapter');
  if (!chapterSelect) return;

  try {
    const res = await fetch('/api/chapters');
    const data = await res.json();
    const chapters = data.success ? data.chapters.filter((c) => c.topic === topic) : [];

    chapterSelect.innerHTML =
      `<option value="">-- General Topic Question --</option>` +
      chapters
        .map((c) => `<option value="${escapeTeacherHtml(c.chapterId)}" ${c.chapterId === selectedChapterId ? 'selected' : ''}>${escapeTeacherHtml(c.title)}</option>`)
        .join('');
  } catch (err) {
    console.error('Failed to load chapters for question modal:', err);
  }
}

function closeQuestionModal() {
  const modal = document.getElementById('questionModal');
  if (window.UniverseUI && typeof window.UniverseUI.closeModal === 'function') {
    window.UniverseUI.closeModal(modal);
  } else if (modal) {
    modal.classList.add('hidden');
  }
}

window.editQuestion = function (questionOrId) {
  const q = typeof questionOrId === 'string' ? teacherQuestionsCache.get(questionOrId) : questionOrId;
  if (q) openQuestionModal(q);
};

window.deleteQuestion = async function (id) {
  if (!id || !confirm('Are you sure you want to delete this question?')) return;
  try {
    const res = await fetch(`/api/questions/${encodeURIComponent(id)}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      const manageTopicSelect = document.getElementById('teacher-manage-topic-select');
      const topic = manageTopicSelect ? manageTopicSelect.value : 'default';
      loadQuestionsForTopic(topic);
    } else {
      alert(data.message || 'Failed to delete');
    }
  } catch (err) {
    alert('Error deleting question');
  }
};

function showTeacherPodiumModal(leaderboard) {
  const sorted = [...leaderboard].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.totalTime || 0) - (b.totalTime || 0);
  });

  const top1 = sorted[0] || { name: 'N/A', score: 0, totalTime: 0 };
  const top2 = sorted[1] || { name: 'N/A', score: 0, totalTime: 0 };
  const top3 = sorted[2] || { name: 'N/A', score: 0, totalTime: 0 };

  const existingModal = document.getElementById('podium-celebration-modal');
  if (existingModal) existingModal.remove();

  const modalHtml = `
    <div id="podium-celebration-modal" style="position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; background: rgba(2, 6, 23, 0.82); padding: 16px;">
      <div style="background: #0f172a; border: 1px solid rgba(168, 85, 247, 0.35); padding: 24px; border-radius: 24px; width: 100%; max-width: 560px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.75); text-align: center; color: #f8fafc;">
        
        <!-- UPDATED FIREWORK BOX (replaces <div class="flex justify-center mb-2">...</div>) -->
        <div style="display: block; width: 100%; height: 160px; margin-bottom: 18px; border-radius: 16px; overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.14); background: #090d1e;">
          <img
            src="/images/celebration.gif"
            alt="Celebration"
            onerror="this.parentElement.style.display='none';"
            style="display: block; width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: cover;"
          />
        </div>

        <div style="margin-bottom: 18px;">
          <h2 style="font-size: 22px; font-weight: 700; color: #ffffff; margin: 0 0 4px 0;">Quiz Winners Podium</h2>
          <p style="font-size: 12px; color: #94a3b8; margin: 0;">Ranked by highest score, with total time as tie-breaker</p>
        </div>

        <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: end; margin-bottom: 20px;">
          <div style="padding: 14px 10px; border-radius: 16px; background: #1e293b; border: 1px solid rgba(255, 255, 255, 0.12); display: flex; flex-direction: column; align-items: center; gap: 4px;">
            <img src="/images/rank-2.png" alt="2nd Place" style="width: 56px; height: 56px; max-width: 56px; max-height: 56px; object-fit: contain; display: block; margin-bottom: 4px;" />
            <div style="font-size: 12px; font-weight: 600; color: #e2e8f0; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeTeacherHtml(top2.name)}</div>
            <div style="font-size: 13px; font-weight: 700; color: #f8fafc;">${escapeTeacherHtml(top2.score)} pts</div>
            <div style="font-size: 11px; color: #94a3b8;">(${escapeTeacherHtml(top2.totalTime || 0)}s)</div>
            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; font-weight: 700; margin-top: 4px;">2nd Place</div>
          </div>

          <div style="padding: 18px 12px; border-radius: 16px; background: linear-gradient(180deg, rgba(234, 179, 8, 0.16), #1e293b); border: 1px solid rgba(250, 204, 21, 0.45); display: flex; flex-direction: column; align-items: center; gap: 4px; transform: translateY(-6px);">
            <img src="/images/rank-1.png" alt="1st Place" style="width: 68px; height: 68px; max-width: 68px; max-height: 68px; object-fit: contain; display: block; margin-bottom: 4px;" />
            <div style="font-size: 13px; font-weight: 700; color: #ffffff; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeTeacherHtml(top1.name)}</div>
            <div style="font-size: 14px; font-weight: 700; color: #fde047;">${escapeTeacherHtml(top1.score)} pts</div>
            <div style="font-size: 11px; color: #fde047;">(${escapeTeacherHtml(top1.totalTime || 0)}s)</div>
            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #facc15; font-weight: 700; margin-top: 4px;">1st Place</div>
          </div>

          <div style="padding: 14px 10px; border-radius: 16px; background: #1e293b; border: 1px solid rgba(255, 255, 255, 0.12); display: flex; flex-direction: column; align-items: center; gap: 4px;">
            <img src="/images/rank-3.png" alt="3rd Place" style="width: 56px; height: 56px; max-width: 56px; max-height: 56px; object-fit: contain; display: block; margin-bottom: 4px;" />
            <div style="font-size: 12px; font-weight: 600; color: #e2e8f0; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeTeacherHtml(top3.name)}</div>
            <div style="font-size: 13px; font-weight: 700; color: #f8fafc;">${escapeTeacherHtml(top3.score)} pts</div>
            <div style="font-size: 11px; color: #94a3b8;">(${escapeTeacherHtml(top3.totalTime || 0)}s)</div>
            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #fb923c; font-weight: 700; margin-top: 4px;">3rd Place</div>
          </div>
        </div>

        <button type="button" onclick="document.getElementById('podium-celebration-modal').remove()" style="width: 100%; padding: 12px 16px; border-radius: 12px; background: #9333ea; color: #ffffff; font-size: 12px; font-weight: 600; border: none; cursor: pointer;">
          Close Podium & View Full Leaderboard
        </button>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  renderTeacherIcons(document.getElementById('podium-celebration-modal'));
}

