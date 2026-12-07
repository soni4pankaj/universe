// --- Participant Quiz & Timer Script ---

document.addEventListener('DOMContentLoaded', () => {
  window.loadedQuestions = [];
  window.timerInterval = null;

  const bgMusic = document.getElementById('bg-music');
  const correctSfx = document.getElementById('correct-sfx');
  const wrongSfx = document.getElementById('wrong-sfx');

  const joinBox = document.getElementById('join-box');
  const waitingBox = document.getElementById('waiting-box');
  const questionBox = document.getElementById('question-box');
  const scoreboardBox = document.getElementById('scoreboard-box');

  const roomInput = document.getElementById('room-input');
  const nameInput = document.getElementById('name-input');
  const joinBtn = document.getElementById('join-btn');
  const errorMsg = document.getElementById('error-msg');
  const playerDisplayName = document.getElementById('player-display-name');

  const questionText = document.getElementById('question-text');
  const timerContainer = document.getElementById('timer-container');
  const timerDisplay = document.getElementById('timer-display');
  const optionsContainer = document.getElementById('options-container');
  const answerStatus = document.getElementById('answer-status');
  const scoreList = document.getElementById('score-list');

  const paperTimerContainer = document.getElementById('paper-timer-container');
  const paperTimerDisplay = document.getElementById('paper-timer-display');

  let currentRoomId = '';
  let selectedBtnRef = null;
  let roomGameMode = 'manual';
  let paperInterval = null;
  let activePaperQuestions = [];

  function escapeParticipantHtml(value) {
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

  function disableAllOptions() {
    if (!optionsContainer) return;
    const buttons = optionsContainer.querySelectorAll('button');
    buttons.forEach((btn) => {
      btn.disabled = true;
      btn.style.opacity = '0.6';
      btn.style.cursor = 'not-allowed';
    });
  }

  function playSoundEffect(audioElement) {
    if (!audioElement) return;
    if (bgMusic && !bgMusic.paused) {
      bgMusic.volume = 0.2;
    }
    audioElement.currentTime = 0;
    audioElement.play().catch((err) => console.log('SFX Play error:', err));
    audioElement.onended = () => {
      if (bgMusic) bgMusic.volume = 1.0;
    };
  }

  window.submitPaperAnswers = function () {
    if (paperInterval) clearInterval(paperInterval);
    if (paperTimerContainer) paperTimerContainer.classList.add('hidden');

    const userAnswers = {};
    let answeredCount = 0;

    activePaperQuestions.forEach((_, qIndex) => {
      const selected = document.querySelector(`input[name="paper-q-${qIndex}"]:checked`);
      if (selected) {
        userAnswers[qIndex] = parseInt(selected.value, 10);
        answeredCount++;
      } else {
        userAnswers[qIndex] = null;
      }
    });

    if (answeredCount === 0 && !confirm('You have not answered any questions. Do you still want to submit?')) {
      return;
    }

    socket.emit('submit_paper_answers', { roomId: currentRoomId, answers: userAnswers });
  };

  const urlParams = new URLSearchParams(window.location.search);
  const roomParam = urlParams.get('room');
  const modeParam = urlParams.get('mode');
  if (roomParam && roomInput) roomInput.value = roomParam;
  if (modeParam) roomGameMode = modeParam;

  if (joinBtn) {
    joinBtn.addEventListener('click', () => {
      const roomId = roomInput ? roomInput.value.trim() : '';
      const name = nameInput ? nameInput.value.trim() : '';

      if (!roomId) {
        if (errorMsg) errorMsg.textContent = 'Invalid room link. Please re-scan the QR code!';
        return;
      }
      if (!name) {
        if (errorMsg) errorMsg.textContent = 'Please enter your name!';
        return;
      }

      if (bgMusic) {
        bgMusic.volume = 1.0;
        bgMusic.play().catch((err) => console.log('Autoplay prevented:', err));
      }

      currentRoomId = roomId;
      socket.emit('join_room', { roomId, name });

      if (playerDisplayName) playerDisplayName.textContent = name;
      if (joinBox) joinBox.classList.add('hidden');
      if (waitingBox) waitingBox.classList.remove('hidden');
    });
  }

  socket.on('lobby_update', () => {
    if (waitingBox) waitingBox.classList.remove('hidden');
  });

  socket.on('joined_successfully', ({ name, mode }) => {
    if (playerDisplayName) playerDisplayName.textContent = name;
    if (joinBox) joinBox.classList.add('hidden');
    if (waitingBox) waitingBox.classList.remove('hidden');
    if (mode) roomGameMode = mode;
  });

  socket.on('error_msg', (msg) => {
    if (errorMsg) errorMsg.textContent = msg;
  });

  socket.on('display_question', (data) => {
    if (paperInterval) clearInterval(paperInterval);
    if (paperTimerContainer) paperTimerContainer.classList.add('hidden');
    if (waitingBox) waitingBox.classList.add('hidden');
    if (scoreboardBox) scoreboardBox.classList.add('hidden');
    if (questionBox) questionBox.classList.remove('hidden');
    if (timerContainer) timerContainer.style.display = 'block';

    if (answerStatus) answerStatus.textContent = '';
    if (questionText) questionText.textContent = `Q${data.questionNumber}: ${data.question}`;

    if (optionsContainer) {
      optionsContainer.innerHTML = '';
      data.options.forEach((opt, index) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.textContent = opt;
        btn.addEventListener('click', () => submitAnswer(index, btn));
        optionsContainer.appendChild(btn);
      });
    }
  });

  socket.on('next_rapid_question', (data) => {
    if (paperInterval) clearInterval(paperInterval);
    if (paperTimerContainer) paperTimerContainer.classList.add('hidden');
    if (waitingBox) waitingBox.classList.add('hidden');
    if (scoreboardBox) scoreboardBox.classList.add('hidden');
    if (questionBox) questionBox.classList.remove('hidden');
    if (timerContainer) timerContainer.style.display = 'block';

    if (answerStatus) answerStatus.textContent = '';
    if (questionText) questionText.textContent = `Q${data.questionIndex}/${data.total}: ${data.question}`;

    if (optionsContainer) {
      optionsContainer.innerHTML = '';
      data.options.forEach((opt, index) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.textContent = opt;
        btn.addEventListener('click', () => submitRapidAnswer(index, btn));
        optionsContainer.appendChild(btn);
      });
    }
  });

  function submitAnswer(selectedIndex, clickedBtn) {
    selectedBtnRef = clickedBtn;
    if (optionsContainer) {
      optionsContainer.querySelectorAll('button').forEach((btn) => { btn.disabled = true; });
    }
    clickedBtn.style.backgroundColor = '#ffc107';
    clickedBtn.style.color = '#000';
    socket.emit('submit_answer', { roomId: currentRoomId, selectedOption: selectedIndex });
  }

  function submitRapidAnswer(selectedIndex, clickedBtn) {
    selectedBtnRef = clickedBtn;
    if (optionsContainer) {
      optionsContainer.querySelectorAll('button').forEach((btn) => { btn.disabled = true; });
    }
    clickedBtn.style.backgroundColor = '#ffc107';
    clickedBtn.style.color = '#000';
    socket.emit('submit_rapid_answer', { roomId: currentRoomId, optionIndex: selectedIndex });
  }

  socket.on('display_paper_quiz', ({ questions }) => {
    activePaperQuestions = Array.isArray(questions) ? questions : [];

    if (waitingBox) waitingBox.classList.add('hidden');
    if (scoreboardBox) scoreboardBox.classList.add('hidden');
    if (questionBox) questionBox.classList.remove('hidden');
    if (timerContainer) timerContainer.style.display = 'none';

    if (paperTimerContainer) {
      paperTimerContainer.classList.remove('hidden');
      paperTimerContainer.style.display = 'block';
    }

    let paperTimeLeft = Math.max(activePaperQuestions.length * 30, 120);
    if (paperInterval) clearInterval(paperInterval);
    paperInterval = setInterval(() => {
      const mins = Math.floor(paperTimeLeft / 60);
      const secs = paperTimeLeft % 60;
      if (paperTimerDisplay) {
        paperTimerDisplay.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
      }
      if (paperTimeLeft <= 0) {
        clearInterval(paperInterval);
        alert('Time is up! Automatically submitting your paper.');
        window.submitPaperAnswers();
      }
      paperTimeLeft--;
    }, 1000);

    if (questionText) {
      questionText.innerHTML = `<h3 style="color: #007bff; text-align: center; margin-bottom: 5px;">Paper Style Exam</h3>`;
    }

    let htmlContent = '';
    activePaperQuestions.forEach((q, qIndex) => {
      const optionsHtml = q.options.map((opt, optIdx) => `
        <label style="display: block; margin: 8px 0; cursor: pointer; padding: 8px; background: #fff; border-radius: 4px; border: 1px solid #ccc;">
          <input type="radio" name="paper-q-${qIndex}" value="${optIdx}" style="margin-right: 8px;"> ${escapeParticipantHtml(opt)}
        </label>
      `).join('');

      htmlContent += `
        <div style="background: #f9f9f9; padding: 15px; margin-bottom: 15px; border-radius: 6px; border: 1px solid #ddd;">
          <p><strong>Q${qIndex + 1}: ${escapeParticipantHtml(q.question)}</strong></p>
          ${optionsHtml}
        </div>
      `;
    });

    htmlContent += `<button type="button" onclick="submitPaperAnswers()" style="background: #28a745; color: white; padding: 12px; width: 100%; border: none; border-radius: 5px; cursor: pointer; font-size: 16px; font-weight: bold; margin-top: 10px;">Submit Paper</button>`;
    if (optionsContainer) optionsContainer.innerHTML = htmlContent;
  });

  socket.on('paper_submitted_success', ({ score, totalTime }) => {
    if (paperInterval) clearInterval(paperInterval);
    if (paperTimerContainer) paperTimerContainer.classList.add('hidden');
    if (questionBox) questionBox.classList.add('hidden');
    if (scoreboardBox) scoreboardBox.classList.remove('hidden');

    const manualNotice = document.getElementById('manual-wait-notice');
    if (manualNotice) manualNotice.classList.add('hidden');

    const myScoreEl = document.getElementById('my-score');
    if (myScoreEl) myScoreEl.textContent = score;

    if (answerStatus) {
      answerStatus.textContent = `Quiz Completed! You scored ${score} points in ${totalTime || 0} seconds.`;
    }
    const scoreboardTitle = document.getElementById('scoreboard-title');
    if (scoreboardTitle) scoreboardTitle.textContent = `Paper Exam Finished! (${totalTime || 0}s)`;
  });

  socket.on('answer_confirmed', ({ isCorrect } = {}) => {
    if (isCorrect === true) {
      if (answerStatus) answerStatus.textContent = 'Correct Answer!';
      playSoundEffect(correctSfx);
      if (selectedBtnRef) {
        selectedBtnRef.style.backgroundColor = '#28a745';
        selectedBtnRef.style.color = '#fff';
      }
    } else if (isCorrect === false) {
      if (answerStatus) answerStatus.textContent = 'Incorrect Answer!';
      playSoundEffect(wrongSfx);
      if (selectedBtnRef) {
        selectedBtnRef.style.backgroundColor = '#dc3545';
        selectedBtnRef.style.color = '#fff';
      }
    }
  });

  socket.on('answer_feedback', ({ correct, score }) => {
    if (correct) {
      if (answerStatus) answerStatus.textContent = 'Correct Answer! (+15 pts)';
      playSoundEffect(correctSfx);
      if (selectedBtnRef) {
        selectedBtnRef.style.backgroundColor = '#28a745';
        selectedBtnRef.style.color = '#fff';
      }
    } else {
      if (answerStatus) answerStatus.textContent = 'Incorrect Answer!';
      playSoundEffect(wrongSfx);
      if (selectedBtnRef) {
        selectedBtnRef.style.backgroundColor = '#dc3545';
        selectedBtnRef.style.color = '#fff';
      }
    }

    const liveScoreEl = document.getElementById('live-my-score');
    if (liveScoreEl && score !== undefined) liveScoreEl.textContent = score;

    const myScoreEl = document.getElementById('my-score');
    if (myScoreEl && score !== undefined) myScoreEl.textContent = score;
  });

  socket.on('timer_tick', (timeLeft) => {
    if (!paperInterval) {
      if (timerDisplay) timerDisplay.textContent = timeLeft;
      if (timeLeft <= 0) {
        disableAllOptions();
        if (answerStatus) answerStatus.textContent = "Time's up! Waiting for next question...";
      }
    }
  });

  socket.on('quiz_ended', () => {
    if (paperInterval) clearInterval(paperInterval);
    if (paperTimerContainer) paperTimerContainer.classList.add('hidden');
    if (bgMusic) {
      bgMusic.pause();
      bgMusic.currentTime = 0;
    }
  });

  socket.on('participant_final_results', (leaderboard) => {
    if (paperInterval) clearInterval(paperInterval);
    if (paperTimerContainer) paperTimerContainer.classList.add('hidden');
    if (questionBox) questionBox.classList.add('hidden');
    if (waitingBox) waitingBox.classList.add('hidden');
    if (scoreboardBox) scoreboardBox.classList.remove('hidden');

    const manualNotice = document.getElementById('manual-wait-notice');
    if (manualNotice) manualNotice.classList.add('hidden');

    const myIndex = leaderboard.findIndex((p) => p.id === socket.id);
    const me = leaderboard[myIndex] || { score: 0, totalTime: 0 };

    const myScoreEl = document.getElementById('my-score');
    if (myScoreEl) myScoreEl.textContent = me.score;

    const scoreboardTitle = document.getElementById('scoreboard-title');
    if (scoreboardTitle) {
      scoreboardTitle.textContent = `Quiz Completed! You finished at Rank #${myIndex + 1}`;
    }

    if (scoreList) {
      scoreList.innerHTML = leaderboard.map((p, index) => {
        const isMe = p.id === socket.id;
        let rankBadge = `#${index + 1}`;
        if (index === 0) rankBadge = '1st';
        if (index === 1) rankBadge = '2nd';
        if (index === 2) rankBadge = '3rd';

        return `
          <li style="display: flex; justify-content: space-between; align-items: center; padding: 10px 15px; margin: 6px 0; border-radius: 6px; ${isMe ? 'font-weight: bold; background: #d1ecf1; border: 1px solid #bee5eb;' : 'background: #e9ecef;'}">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span><strong>${escapeParticipantHtml(rankBadge)}</strong></span>
              <span>${escapeParticipantHtml(p.name)} ${isMe ? '(You)' : ''}</span>
            </div>
            <div style="text-align: right;">
              <strong>${escapeParticipantHtml(p.score)}</strong> pts <br><small style="color: #666;">(${escapeParticipantHtml(p.totalTime || 0)}s)</small>
            </div>
          </li>
        `;
      }).join('');
    }
  });
});
