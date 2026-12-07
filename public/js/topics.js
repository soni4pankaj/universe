// --- Topic Master Management Script ---

async function loadTopicsMaster() {
  const ui = window.UniverseUI || {};
  const esc = ui.escapeHtml || ((v) => String(v ?? ''));

  try {
    const res = await fetch('/api/admin/topics');
    const data = await res.json();

    if (data.success) {
      const checkboxContainer = document.getElementById('user-topics-checkboxes');
      const editCheckboxContainer = document.getElementById('edit-user-topics-checkboxes');
      const tagsContainer = document.getElementById('topic-tags-container');

      if (checkboxContainer) checkboxContainer.innerHTML = '';
      if (editCheckboxContainer) editCheckboxContainer.innerHTML = '';
      if (tagsContainer) tagsContainer.innerHTML = '';

      if (!data.topics || data.topics.length === 0) {
        if (checkboxContainer) {
          checkboxContainer.innerHTML = '<span class="text-xs text-slate-500">No topics found. Add one above!</span>';
        }
        if (editCheckboxContainer) {
          editCheckboxContainer.innerHTML = '<span class="text-xs text-slate-500">No topics found.</span>';
        }
        return;
      }

      data.topics.forEach((t) => {
        const safeName = esc(t.name);

        if (tagsContainer) {
          tagsContainer.innerHTML += `
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-300 font-medium">
              <span data-icon="check"></span>
              <span>${safeName}</span>
            </span>
          `;
        }

        if (checkboxContainer) {
          checkboxContainer.innerHTML += `
            <label class="inline-flex items-center gap-2 text-xs text-slate-200">
              <input type="checkbox" name="selectedTopics" value="${safeName}" class="topic-checkbox" />
              <span>${safeName}</span>
            </label>
          `;
        }

        if (editCheckboxContainer) {
          editCheckboxContainer.innerHTML += `
            <label class="inline-flex items-center gap-2 text-xs text-slate-200">
              <input type="checkbox" name="editSelectedTopics" value="${safeName}" class="edit-topic-checkbox" />
              <span>${safeName}</span>
            </label>
          `;
        }
      });

      if (ui.renderIcons) ui.renderIcons(document);
    }
  } catch (err) {
    console.error('Failed to load topic list:', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const createTopicForm = document.getElementById('createTopicForm');
  if (createTopicForm) {
    createTopicForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('new-topic-name');
      const name = nameInput ? nameInput.value.trim() : '';

      if (!name) return;

      try {
        const res = await fetch('/api/admin/topics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name })
        });
        const data = await res.json();

        if (data.success) {
          if (nameInput) nameInput.value = '';
          loadTopicsMaster();
        } else {
          alert(data.message);
        }
      } catch (err) {
        alert('Error adding topic');
      }
    });
  }
});
