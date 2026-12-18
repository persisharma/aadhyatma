package expo.modules.vedanshpacks

import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ContentPacksModule : Module() {
  // Validate the actual installed APK signer, never an identity supplied by JS.
  // Keep certificate rotation explicit. Play can serve different signers by API level.
  @Suppress("DEPRECATION")
  private val reader by lazy {
    val context = requireNotNull(appContext.reactContext)
    val pm = context.packageManager
    val name = context.packageName
    val signatures = if (Build.VERSION.SDK_INT >= 28) {
      requireNotNull(pm.getPackageInfo(name, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo).apkContentsSigners
    } else {
      pm.getPackageInfo(name, PackageManager.GET_SIGNATURES).signatures
    }
    PackReader(BuildConfig.PACK_KEY, name, BuildConfig.APP_ID,
      requireNotNull(signatures).map { it.toByteArray() }.toTypedArray(), BuildConfig.SIGNERS)
  }

  private fun unpack(id: String, data: String): String =
    reader.open(id, Base64.decode(data, Base64.NO_WRAP))

  override fun definition() = ModuleDefinition {
    Name("VedanshContentPacks")
    Function("open") { id: String, data: String -> unpack(id, data) }
    AsyncFunction("openPart") { id: String, data: String -> unpack(id, data) }
  }
}
