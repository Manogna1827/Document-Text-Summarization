// public/app.js
const dropArea = document.getElementById('drop-area');
const fileElem = document.getElementById('fileElem');
const selectBtn = document.getElementById('selectBtn');
const uploadBtn = document.getElementById('uploadBtn');
const loading = document.getElementById('loading');
const errorMsg = document.getElementById('errorMsg');
const lengthSelect = document.getElementById('lengthSelect');

let selectedFile = null;

selectBtn.addEventListener('click', () => fileElem.click());
fileElem.addEventListener('change', (e) => {
  selectedFile = e.target.files[0];
  document.getElementById('drop-text').textContent = selectedFile ? selectedFile.name : 'Drag & drop file here or click to select';
});

['dragenter','dragover'].forEach(ev => {
  dropArea.addEventListener(ev, (e) => {
    e.preventDefault(); e.stopPropagation();
    dropArea.classList.add('dragover');
  });
});
['dragleave','drop'].forEach(ev => {
  dropArea.addEventListener(ev, (e) => {
    e.preventDefault(); e.stopPropagation();
    dropArea.classList.remove('dragover');
  });
});
dropArea.addEventListener('drop', (e) => {
  const dt = e.dataTransfer;
  const file = dt.files[0];
  if (file) {
    selectedFile = file;
    document.getElementById('drop-text').textContent = file.name;
  }
});
// dropArea.addEventListener('click', () => fileElem.click());

uploadBtn.addEventListener('click', async () => {
  errorMsg.textContent = '';
  if (!selectedFile) return errorMsg.textContent = 'Please select a file first.';
  const form = new FormData();
  form.append('file', selectedFile);
  form.append('length', lengthSelect.value);

  // UI states
  loading.style.display = 'inline-block';
  uploadBtn.disabled = true;

  try {
    const res = await fetch("/api/upload", {
      method: 'POST',
      body: form
    });
    if (!res.ok) {
      const err = await res.json().catch(()=>({ error: 'Unknown error' }));
      throw new Error(err.error || 'Upload failed');
    }
    const data = await res.json();

    // Show extracted text & summary
    document.getElementById('extractedText').textContent = data.extracted_text || '';
    document.getElementById('extractedCard').classList.remove('d-none');

    document.getElementById('summaryText').textContent = data.summary || '(no summary)';
    const kp = document.getElementById('keyPoints');
    kp.innerHTML = '';
    (data.key_points || []).forEach(p => {
      const li = document.createElement('li'); li.textContent = p; kp.appendChild(li);
    });

    const imp = document.getElementById('improvements'); imp.innerHTML = '';
    (data.improvements || []).forEach(s => {
      const li = document.createElement('li'); li.textContent = s; imp.appendChild(li);
    });

    document.getElementById('summaryCard').classList.remove('d-none');

    // download button
    document.getElementById('downloadBtn').onclick = () => {
      const content = `Summary:\n${data.summary}\n\nKey Points:\n${(data.key_points||[]).map(x=>'- '+x).join('\n')}\n\nImprovements:\n${(data.improvements||[]).map((x,i)=> (i+1)+'. '+x).join('\n')}`;
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'summary.txt'; a.click();
      URL.revokeObjectURL(url);
    };

  } catch (err) {
    console.error(err);
    errorMsg.textContent = err.message || 'Processing error.';
  } finally {
    loading.style.display = 'none';
    uploadBtn.disabled = false;
  }
});
