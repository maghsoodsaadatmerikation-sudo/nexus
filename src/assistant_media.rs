//! Local media inspection, not decoding, transcription, OCR or vision inference.
//! The caller supplies bytes already selected by the user. No filesystem/network.
use serde::Serialize;

const MAX_IMAGE: usize = 1_500_000;
const MAX_AUDIO: usize = 16 * 1024 * 1024;
const MAX_PIXELS: u64 = 8_000_000;
const MAX_SIDE: u32 = 4096;
const MAX_CHUNKS: usize = 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MediaError { Size, InvalidHeader, Unsupported, Dimensions, InvalidAudio }

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "format", rename_all = "snake_case")]
pub enum MediaInfo {
    PngHeader { width: u32, height: u32, bit_depth: u8, color_type: u8 },
    PcmWav { channels: u16, sample_rate: u32, bits_per_sample: u16, frames: u64, duration_seconds: f64 },
}

fn be32(b: &[u8]) -> u32 { u32::from_be_bytes([b[0], b[1], b[2], b[3]]) }
fn le32(b: &[u8]) -> u32 { u32::from_le_bytes([b[0], b[1], b[2], b[3]]) }
fn le16(b: &[u8]) -> u16 { u16::from_le_bytes([b[0], b[1]]) }

/// Inspect the PNG signature and IHDR, not the integrity of the whole image.
/// Never use the result as proof that a decoder can safely open the file.
pub fn png_header(bytes: &[u8]) -> Result<MediaInfo, MediaError> {
    if bytes.len() < 33 || bytes.len() > MAX_IMAGE { return Err(MediaError::Size); }
    if &bytes[..8] != b"\x89PNG\r\n\x1a\n" || be32(&bytes[8..12]) != 13 || &bytes[12..16] != b"IHDR" {
        return Err(MediaError::InvalidHeader);
    }
    let width = be32(&bytes[16..20]);
    let height = be32(&bytes[20..24]);
    if width == 0 || height == 0 || width > MAX_SIDE || height > MAX_SIDE
        || u64::from(width) * u64::from(height) > MAX_PIXELS {
        return Err(MediaError::Dimensions);
    }
    let bit_depth = bytes[24];
    let color_type = bytes[25];
    let valid_depth = match color_type {
        0 => matches!(bit_depth,1|2|4|8|16),
        2|4|6 => matches!(bit_depth,8|16),
        3 => matches!(bit_depth,1|2|4|8),
        _ => false,
    };
    if !valid_depth || bytes[26] != 0 || bytes[27] != 0 || bytes[28] > 1 {
        return Err(MediaError::Unsupported);
    }
    // CRC32 of the chunk type and 13-byte IHDR data.
    let mut crc = 0xffff_ffffu32;
    for &byte in &bytes[12..29] {
        crc ^= u32::from(byte);
        for _ in 0..8 {
            crc = if crc & 1 == 1 { (crc >> 1) ^ 0xedb8_8320 } else { crc >> 1 };
        }
    }
    if !crc != be32(&bytes[29..33]) { return Err(MediaError::InvalidHeader); }
    Ok(MediaInfo::PngHeader { width, height, bit_depth, color_type })
}

/// Inspect bounded, uncompressed PCM RIFF/WAVE structure without decoding audio.
/// Reject inconsistent format and data lengths, duplicate chunks and unsupported codecs.
pub fn pcm_wav(bytes: &[u8]) -> Result<MediaInfo, MediaError> {
    if bytes.len() < 12 || bytes.len() > MAX_AUDIO { return Err(MediaError::Size); }
    if &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WAVE"
        || u64::from(le32(&bytes[4..8])) + 8 != bytes.len() as u64 {
        return Err(MediaError::InvalidHeader);
    }
    let mut offset = 12usize;
    let mut chunks = 0;
    let mut format = None;
    let mut data_size = None;
    while offset < bytes.len() {
        chunks += 1;
        if chunks > MAX_CHUNKS || bytes.len()-offset < 8 { return Err(MediaError::InvalidAudio); }
        let kind = &bytes[offset..offset+4];
        let size = le32(&bytes[offset+4..offset+8]) as usize;
        let start = offset + 8;
        let end = start.checked_add(size).ok_or(MediaError::InvalidAudio)?;
        let next = end.checked_add(size%2).ok_or(MediaError::InvalidAudio)?;
        if next > bytes.len() { return Err(MediaError::InvalidAudio); }
        if kind == b"fmt " {
            if format.is_some() || size != 16 { return Err(MediaError::Unsupported); }
            let f = &bytes[start..end];
            if le16(&f[..2]) != 1 { return Err(MediaError::Unsupported); }
            let channels = le16(&f[2..4]);
            let rate = le32(&f[4..8]);
            let byte_rate = le32(&f[8..12]);
            let align = le16(&f[12..14]);
            let bits = le16(&f[14..16]);
            if !(1..=8).contains(&channels) || !(8000..=192000).contains(&rate)
                || !matches!(bits,8|16|24|32) || align != channels*(bits/8)
                || byte_rate != rate*u32::from(align) {
                return Err(MediaError::InvalidAudio);
            }
            format = Some((channels,rate,align,bits));
        } else if kind == b"data" {
            if data_size.is_some() || format.is_none() { return Err(MediaError::InvalidAudio); }
            data_size = Some(size);
        }
        offset = next;
    }
    let (channels,sample_rate,align,bits_per_sample) = format.ok_or(MediaError::InvalidAudio)?;
    let size = data_size.ok_or(MediaError::InvalidAudio)?;
    if size == 0 || size % usize::from(align) != 0 { return Err(MediaError::InvalidAudio); }
    let frames = (size / usize::from(align)) as u64;
    Ok(MediaInfo::PcmWav { channels,sample_rate,bits_per_sample,frames,
        duration_seconds: frames as f64 / f64::from(sample_rate) })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn png() -> Vec<u8> {
        // Standard IHDR for a 1x1 8-bit RGBA image; header only.
        vec![137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137]
    }
    fn wav() -> Vec<u8> {
        let mut b=Vec::new();
        b.extend(b"RIFF"); b.extend(40u32.to_le_bytes()); b.extend(b"WAVEfmt ");
        b.extend(16u32.to_le_bytes()); b.extend(1u16.to_le_bytes()); b.extend(1u16.to_le_bytes());
        b.extend(8000u32.to_le_bytes()); b.extend(16000u32.to_le_bytes());
        b.extend(2u16.to_le_bytes()); b.extend(16u16.to_le_bytes());
        b.extend(b"data"); b.extend(4u32.to_le_bytes()); b.extend([0u8;4]); b
    }
    #[test]
    fn png_metadata_and_crc() {
        assert_eq!(png_header(&png()),Ok(MediaInfo::PngHeader{width:1,height:1,bit_depth:8,color_type:6}));
        let mut b=png(); b[32]^=1;
        assert_eq!(png_header(&b),Err(MediaError::InvalidHeader));
        b[16]=255;
        assert_eq!(png_header(&b),Err(MediaError::Dimensions));
    }
    #[test]
    fn exact_pcm_duration_and_format() {
        assert_eq!(pcm_wav(&wav()),Ok(MediaInfo::PcmWav{channels:1,sample_rate:8000,bits_per_sample:16,frames:2,duration_seconds:0.00025}));
        let mut b=wav(); b[20]=3;
        assert_eq!(pcm_wav(&b),Err(MediaError::Unsupported));
        let mut b=wav(); b[32]=0;
        assert_eq!(pcm_wav(&b),Err(MediaError::InvalidAudio));
    }
    #[test]
    fn truncated_and_misleading_chunks_rejected() {
        let mut b=wav(); b.pop();
        assert_eq!(pcm_wav(&b),Err(MediaError::InvalidHeader));
        let mut b=wav(); b[40..44].copy_from_slice(&u32::MAX.to_le_bytes());
        assert_eq!(pcm_wav(&b),Err(MediaError::InvalidAudio));
        for n in 0..33 { assert!(png_header(&png()[..n]).is_err()); }
    }
}
