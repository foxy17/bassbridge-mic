// What the code on the PC says: version, address, port, one-time password and the hash of the PC's
// certificate. It comes after the # of the address, which browsers never send to the website.

const LENGTH = 55;
const VERSION = 1;

const hex = (bytes, separator) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(separator);

/** Reads an invitation from the address. Null if there is none. */
export function readInvitation(hash) {
  let bytes;
  try {
    const base64 = hash.slice(1).replace(/-/g, '+').replace(/_/g, '/');
    bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  } catch {
    return null;
  }
  if (bytes.length !== LENGTH || bytes[0] !== VERSION) return null;
  return {
    ip: bytes.slice(1, 5).join('.'),
    port: bytes[5] << 8 | bytes[6],
    password: hex(bytes.slice(7, 23), ''),
    certificateHash: hex(bytes.slice(23), ':').toUpperCase(),
  };
}
