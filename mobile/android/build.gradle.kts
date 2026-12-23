allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}

// AGP's release lint crashes while parsing the doc comments of these plugins
// (Firebase Core's Kotlin, image_picker's ExifDataCopier.java, camerax's AnalyzerProxyApi.java).
// The app's own release lint and Flutter analysis remain enabled.
subprojects {
    if (name in setOf("firebase_core", "image_picker_android", "camera_android_camerax")) {
        tasks.matching { it.name.startsWith("lintVital") }.configureEach {
            enabled = false
        }
    }
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
