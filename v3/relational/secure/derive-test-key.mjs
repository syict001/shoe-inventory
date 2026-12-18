// Operators only. The output is a test-only secret and must never be committed.
export async function deriveTestKey(pass,salt){
 const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:Uint8Array.from(atob(salt),c=>c.charCodeAt(0)),iterations:600000,hash:'SHA-256'},raw,256);
 return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
