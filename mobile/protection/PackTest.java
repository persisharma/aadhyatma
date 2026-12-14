package expo.modules.vedanshpacks;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.io.BufferedReader;
import java.io.InputStreamReader;

// Run with the JDK source launcher, using the same Java decoder as Android.
class PackTest {
  interface Operation { void run() throws Exception; }
  static void rejects(Operation action) throws Exception {
    try { action.run(); } catch (java.security.GeneralSecurityException | SecurityException e) { return; }
    throw new AssertionError("Accepted invalid content");
  }

  public static void main(String[] args) throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    String key = in.readLine();
    byte[][] certs = {new byte[]{1,2,3}};
    String pin = in.readLine();
    PackReader reader = new PackReader(key, "app", "app", certs, pin);
    rejects(() -> new PackReader(key, "clone", "app", certs, pin));
    rejects(() -> new PackReader(key, "app", "app", new byte[][]{new byte[]{0}}, pin));
    rejects(() -> new PackReader(key, "app", "app", new byte[][]{}, pin));
    int count = 0;
    for (String line; (line = in.readLine()) != null;) {
      String[] items = line.split(" ");
      byte[] data = Base64.getDecoder().decode(items[1]);
      String value = reader.open(items[0], data);
      byte[] hash = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
      if (!MessageDigest.isEqual(hash, Base64.getDecoder().decode(items[2]))) throw new AssertionError(items[0]);
      if (count++ == 0) {
        rejects(() -> reader.open("wrong", data));
        data[data.length - 1] ^= 1;
        rejects(() -> reader.open(items[0], data));
      }
    }
    if (count == 0) throw new AssertionError("No packs");
    System.out.println("Verified " + count + " packs");
  }
}
