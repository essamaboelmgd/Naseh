package app.naseh.naseh

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import com.googlecode.tesseract.android.TessBaseAPI
import java.io.File

class LocalReceiptReader(private val context: Context) {
    fun read(uri: Uri): String {
        val resolver = context.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        require(bounds.outWidth > 0 && bounds.outHeight > 0)
        val pixels = bounds.outWidth.toLong() * bounds.outHeight
        require(pixels <= 24_000_000)
        var sample = 1
        while (pixels / (sample.toLong() * sample) > 4_000_000) sample *= 2
        val orientation = runCatching {
            resolver.openInputStream(uri)?.use {
                ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
            }
        }.getOrNull()
        val bitmap = resolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample })
        } ?: throw IllegalArgumentException("Invalid image")
        val matrix = Matrix().apply {
            when (orientation) {
                ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> setScale(-1f, 1f)
                ExifInterface.ORIENTATION_ROTATE_180 -> setRotate(180f)
                ExifInterface.ORIENTATION_FLIP_VERTICAL -> setScale(1f, -1f)
                ExifInterface.ORIENTATION_TRANSPOSE -> { setRotate(90f); postScale(-1f, 1f) }
                ExifInterface.ORIENTATION_ROTATE_90 -> setRotate(90f)
                ExifInterface.ORIENTATION_TRANSVERSE -> { setRotate(-90f); postScale(-1f, 1f) }
                ExifInterface.ORIENTATION_ROTATE_270 -> setRotate(-90f)
            }
        }
        val image = if (matrix.isIdentity) bitmap else Bitmap.createBitmap(
            bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true,
        )
        val tess = TessBaseAPI()
        try {
            val data = prepareLanguages(context)
            check(tess.init(data.absolutePath, "ara+eng"))
            tess.setPageSegMode(TessBaseAPI.PageSegMode.PSM_AUTO)
            tess.setVariable("preserve_interword_spaces", "1")
            tess.setImage(image)
            return tess.getUTF8Text().orEmpty().take(20000)
        } finally {
            tess.recycle()
            if (image !== bitmap) image.recycle()
            bitmap.recycle()
        }
    }

    companion object {
        @Synchronized
        private fun prepareLanguages(context: Context): File {
            val root = File(context.filesDir, "receipt-ocr-v1")
            val data = File(root, "tessdata")
            check(data.isDirectory || data.mkdirs())
            for (name in listOf("ara.traineddata", "eng.traineddata")) {
                val destination = File(data, name)
                if (destination.isFile && destination.length() > 0) continue
                val temporary = File(data, "$name.tmp")
                context.assets.open("tessdata/$name").use { input ->
                    temporary.outputStream().use { output -> input.copyTo(output) }
                }
                check(temporary.renameTo(destination))
            }
            return root
        }
    }
}
