// ══════════════════ CLOUDINARY ══════════════════
const CLOUDINARY_SINGLE_UPLOAD_LIMIT = 100 * 1024 * 1024;
const CLOUDINARY_CHUNK_SIZE = 20 * 1024 * 1024;

async function uploadCloudChunked(file, folder, resourceType, prog) {
  const uploadId = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let responseData;

  for (let start = 0; start < file.size; start += CLOUDINARY_CHUNK_SIZE) {
    const end = Math.min(start + CLOUDINARY_CHUNK_SIZE, file.size);
    const formData = new FormData();
    formData.append('file', file.slice(start, end), file.name);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', folder);

    responseData = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`);
      xhr.setRequestHeader('Content-Range', `bytes ${start}-${end - 1}/${file.size}`);
      xhr.setRequestHeader('X-Unique-Upload-Id', uploadId);
      xhr.upload.onprogress = event => {
        if (event.lengthComputable && prog) {
          const uploaded = start + (end - start) * (event.loaded / event.total);
          prog.style.width = Math.round(uploaded / file.size * 100) + '%';
        }
      };
      xhr.onload = () => {
        let data;
        try { data = JSON.parse(xhr.responseText); } catch (error) { data = {}; }
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(`${xhr.status ? `HTTP ${xhr.status} : ` : ''}${data.error?.message || 'Upload refusé par Cloudinary'}`));
      };
      xhr.onerror = () => reject(new Error('Erreur réseau ou CORS pendant l’envoi à Cloudinary'));
      xhr.send(formData);
    });
  }

  if (!responseData?.secure_url) throw new Error('Réponse Cloudinary incomplète');
  return responseData.secure_url;
}

async function uploadCloud(file, folder, resourceType='image') {
  const bar=document.getElementById('upload-bar');
  const prog=document.getElementById('upload-progress');
  if (bar) bar.style.display='block';
  if (prog) prog.style.width='0%';
  try {
    if (resourceType === 'video' && file.size > CLOUDINARY_SINGLE_UPLOAD_LIMIT) {
      const url = await uploadCloudChunked(file, folder, resourceType, prog);
      if (bar) bar.style.display='none';
      return url;
    }
    const fd=new FormData();
    fd.append('file',file);
    fd.append('upload_preset',CLOUDINARY_UPLOAD_PRESET);
    fd.append('folder',folder);
    return new Promise((res,rej) => {
      const xhr=new XMLHttpRequest();
      xhr.open('POST',`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`);
      xhr.upload.onprogress=e=>{if(e.lengthComputable && prog) prog.style.width=Math.round(e.loaded/e.total*100)+'%';};
      xhr.onload=()=>{
        if (bar) bar.style.display='none';
        if(xhr.status===200){
          const d=JSON.parse(xhr.responseText);
          const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
          const url = resourceType==='image' && !isGif
            ? d.secure_url.replace('/upload/','/upload/q_auto,f_auto,w_800/')
            : d.secure_url;
          res(url);
        } else {
          let message = 'Upload échoué';
          try { message = JSON.parse(xhr.responseText).error?.message || message; } catch (error) { /* Keep the generic upload error. */ }
          rej(new Error(`${xhr.status ? `HTTP ${xhr.status} : ` : ''}${message}`));
        }
      };
      xhr.onerror=()=>{if (bar) bar.style.display='none';rej(new Error('Erreur réseau ou CORS pendant l’envoi à Cloudinary'));};
      xhr.send(fd);
    });
  } catch(e) {
    if (bar) bar.style.display='none';
    throw new Error('Upload échoué : '+(e.message||'erreur'));
  }
}
