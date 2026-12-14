use serde::Serialize;
use std::fs::File;
use std::io::Read;
use std::path::Path;

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MediaInfo {
    pub path: String,
    pub name: String,
    pub size: u64,
    pub kind: MediaKind,
    pub animated: bool,
}

#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum MediaKind {
    Image,
    Video,
}

const MAX_SCAN: usize = 1 << 20;

pub fn media_kind(path: &Path) -> Option<MediaKind> {
    match path.extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" | "svg" | "avif" | "ico" => Some(MediaKind::Image),
        "mp4" | "m4v" | "webm" | "mov" => Some(MediaKind::Video),
        _ => None,
    }
}

pub fn is_animated(path: &Path) -> bool {
    let mut f = match File::open(path) {
        Ok(f) => f,
        Err(_) => return false,
    };

    let mut buf: Vec<u8> = Vec::with_capacity(MAX_SCAN);
    let mut chunk = [0u8; 64 * 1024];
    while buf.len() < MAX_SCAN {
        match f.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => buf.extend_from_slice(&chunk[..n]),
            Err(_) => break,
        }
    }
    if buf.len() < 12 {
        return false;
    }

    if buf.starts_with(b"GIF87a") || buf.starts_with(b"GIF89a") {
        return gif_animated(&buf);
    }
    if buf.starts_with(b"RIFF") && buf.get(8..12) == Some(b"WEBP") {
        return webp_animated(&buf);
    }
    if buf.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]) {
        return png_animated(&buf);
    }
    false
}

fn skip_sub_blocks(buf: &[u8], mut pos: usize) -> usize {
    while pos < buf.len() {
        let len = buf[pos] as usize;
        pos += 1;
        if len == 0 {
            break;
        }
        pos = pos.saturating_add(len);
    }
    pos
}

fn gif_animated(buf: &[u8]) -> bool {
    if buf.len() < 13 {
        return false;
    }
    let mut pos = 6usize + 7; // signature + logical screen descriptor
    let flags = buf[10];
    if flags & 0x80 != 0 {
        let gct_size = 3 * (1 << ((flags & 0x07) + 1));
        pos = pos.saturating_add(gct_size);
    }

    let mut images = 0u32;
    while pos < buf.len() {
        match buf[pos] {
            0x2C => {
                images += 1;
                if images >= 2 {
                    return true;
                }
                if pos + 10 > buf.len() {
                    return false;
                }
                let packed = buf[pos + 9];
                pos += 10;
                if packed & 0x80 != 0 {
                    let lct_size = 3 * (1 << ((packed & 0x07) + 1));
                    pos = pos.saturating_add(lct_size);
                }
                if pos >= buf.len() {
                    return false;
                }
                pos += 1; // LZW minimum code size
                pos = skip_sub_blocks(buf, pos);
            }
            0x21 => {
                pos += 1;
                if pos >= buf.len() {
                    return false;
                }
                let label = buf[pos];
                pos += 1;
                if label == 0xF9 {
                    // Graphics Control Extension
                    if pos + 1 >= buf.len() {
                        return false;
                    }
                    let sz = buf[pos] as usize;
                    pos = pos.saturating_add(1 + sz + 1);
                } else {
                    pos = skip_sub_blocks(buf, pos);
                }
            }
            _ => return false,
        }
    }
    false
}

fn webp_animated(buf: &[u8]) -> bool {
    let mut pos = 12usize;
    let total = buf.len();
    while pos + 8 <= total {
        let fourcc = &buf[pos..pos + 4];
        let size = u32::from_le_bytes([buf[pos + 4], buf[pos + 5], buf[pos + 6], buf[pos + 7]]) as usize;
        let payload = pos + 8;
        if fourcc == b"VP8X" {
            if payload + 1 > total {
                return false;
            }
            return buf[payload] & 0x02 != 0;
        }
        if fourcc == b"ANMF" {
            return true;
        }
        if size > total.saturating_sub(payload) {
            break;
        }
        pos = payload + size;
        if size & 1 == 1 {
            pos += 1; // padding byte
        }
    }
    false
}

fn png_animated(buf: &[u8]) -> bool {
    let mut pos = 8usize;
    let total = buf.len();
    while pos + 8 <= total {
        let len = u32::from_be_bytes([buf[pos], buf[pos + 1], buf[pos + 2], buf[pos + 3]]) as usize;
        let typ = &buf[pos + 4..pos + 8];
        if typ == b"acTL" {
            return true;
        }
        if len > total.saturating_sub(pos + 8) {
            break;
        }
        pos = pos + 8 + len + 4; // length + type + data + CRC
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_media_by_final_extension() {
        for name in ["clip.MP4", "clip.m4v", "clip.WebM", "clip.mov"] {
            assert_eq!(media_kind(Path::new(name)), Some(MediaKind::Video));
        }
        assert_eq!(media_kind(Path::new("image.GIF")), Some(MediaKind::Image));
        assert_eq!(media_kind(Path::new("clip.mp4.txt")), None);
        assert_eq!(media_kind(Path::new("clip")), None);
    }

    fn static_gif() -> Vec<u8> {
        // GIF89a + logical screen descriptor + one image, then trailer
        let mut b = b"GIF89a".to_vec();
        b.extend_from_slice(&[0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00]);
        b.extend_from_slice(&[0x00, 0x00, 0x00, 0xFF, 0xFF, 0xFF]); // global color table
        b.push(0x2C); // image separator
        b.extend_from_slice(&[0, 0, 0, 0, 1, 0, 1, 0, 0]);
        b.push(0x02);
        b.push(0x02);
        b.push(0x44);
        b.push(0x01);
        b.push(0x00); // sub-block end
        b.push(0x3B); // trailer
        b
    }

    fn animated_gif() -> Vec<u8> {
        let mut b = static_gif();
        // insert a second frame before the trailer
        b.pop(); // remove trailer
        b.extend_from_slice(&[0x21, 0xF9, 0x04, 0x04, 0x0A, 0x00, 0x00, 0x00]);
        b.push(0x2C);
        b.extend_from_slice(&[0, 0, 0, 0, 1, 0, 1, 0, 0]);
        b.push(0x02);
        b.push(0x02);
        b.push(0x44);
        b.push(0x01);
        b.push(0x00);
        b.push(0x3B);
        b
    }

    fn static_webp() -> Vec<u8> {
        // RIFF + WEBP + VP8 chunk (no animation)
        let mut b = b"RIFF".to_vec();
        b.extend_from_slice(&[0x24, 0x00, 0x00, 0x00]); // file size
        b.extend_from_slice(b"WEBP");
        b.extend_from_slice(b"VP8 ");
        b.extend_from_slice(&[0x10, 0x00, 0x00, 0x00]);
        b.extend_from_slice(&[0u8; 16]);
        b
    }

    fn animated_webp() -> Vec<u8> {
        // RIFF + WEBP + VP8X with animation flag set (bit 1)
        let mut b = b"RIFF".to_vec();
        b.extend_from_slice(&[0x24, 0x00, 0x00, 0x00]);
        b.extend_from_slice(b"WEBP");
        b.extend_from_slice(b"VP8X");
        b.extend_from_slice(&[0x0A, 0x00, 0x00, 0x00]);
        b.extend_from_slice(&[0x02, 0x00, 0x00, 0x00, 0, 0, 0, 0, 0, 0]); // animation flag + canvas
        b
    }

    fn static_png() -> Vec<u8> {
        let mut b = vec![0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
        b.extend_from_slice(&[0, 0, 0, 13]);
        b.extend_from_slice(b"IHDR");
        b.extend_from_slice(&[0u8; 17]);
        b
    }

    fn animated_apng() -> Vec<u8> {
        let mut b = static_png();
        b.extend_from_slice(&[0, 0, 0, 8]);
        b.extend_from_slice(b"acTL");
        b.extend_from_slice(&[0u8; 12]); // data + CRC
        b
    }

    #[test]
    fn gif_detection() {
        assert!(!is_animated(&temp_file("a.gif", &static_gif())));
        assert!(is_animated(&temp_file("a.gif", &animated_gif())));
    }

    #[test]
    fn webp_detection() {
        assert!(!is_animated(&temp_file("a.webp", &static_webp())));
        assert!(is_animated(&temp_file("a.webp", &animated_webp())));
    }

    #[test]
    fn png_detection() {
        assert!(!is_animated(&temp_file("a.png", &static_png())));
        assert!(is_animated(&temp_file("a.png", &animated_apng())));
    }

    fn temp_file(name: &str, data: &[u8]) -> std::path::PathBuf {
        let dir = std::env::temp_dir();
        let p = dir.join(name);
        std::fs::write(&p, data).unwrap();
        p
    }
}
