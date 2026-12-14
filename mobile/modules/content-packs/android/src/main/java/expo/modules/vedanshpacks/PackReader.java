package expo.modules.vedanshpacks;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.zip.InflaterInputStream;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** No file writes, plaintext cache or network fallback. Shared with the JVM interoperability test. */
final class PackReader {
  private static final int LIMIT = 8 * 1024 * 1024;
  private final SecretKeySpec key;

  PackReader(String hex, String appId, String expectedId, byte[][] signers, String allowed) throws Exception {
    if (!expectedId.equals(appId) || signers.length != 1 || !hex.matches("[0-9a-f]{64}")) {
      throw new SecurityException("Invalid content runtime");
    }
    byte[] digest = MessageDigest.getInstance("SHA-256").digest(signers[0]);
    boolean valid = false;
    for (String pin : allowed.split(",")) {
      valid |= MessageDigest.isEqual(digest, decodeHex(pin));
    }
    if (!valid) throw new SecurityException("Unrecognized application signer");
    key = new SecretKeySpec(decodeHex(hex), "AES");
  }

  private static byte[] decodeHex(String s) {
    if (s.length() != 64) throw new SecurityException("Invalid key length");
    byte[] out = new byte[32];
    for (int i = 0; i < out.length; i++) out[i] = (byte) Integer.parseInt(s.substring(2*i, 2*i+2), 16);
    return out;
  }

  String open(String id, byte[] input) throws Exception {
    if (input.length < 29 || input.length > LIMIT + 65536) throw new SecurityException("Invalid pack size");
    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, Arrays.copyOf(input, 12)));
    cipher.updateAAD(("vedansh-1/" + id).getBytes(StandardCharsets.UTF_8));
    byte[] compressed = cipher.doFinal(input, 12, input.length - 12);
    try (InflaterInputStream stream = new InflaterInputStream(new ByteArrayInputStream(compressed))) {
      ByteArrayOutputStream result = new ByteArrayOutputStream();
      byte[] block = new byte[8192];
      for (int n; (n = stream.read(block)) != -1;) {
        if (result.size() + n > LIMIT) throw new SecurityException("Content too large");
        result.write(block, 0, n);
      }
      return result.toString("UTF-8");
    }
  }
}
