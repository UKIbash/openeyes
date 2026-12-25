package org.openeyes.app

import java.io.File
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.openeyes.app.core.Core
import org.openeyes.app.core.Frame
import org.openeyes.app.core.Strings

class CoreTest {
    private fun plain(v: Int) = Frame(ByteArray(640 * 480 * 4) { v.toByte() }, 640, 480)

    private fun matchesAnswer(said: List<String>, expected: String) =
        expected.isNotEmpty() && said.joinToString(" ") == expected

    @Test fun rejectsChangedAnswers() {
        val bill = "I see a 20 dollar bill."
        assertTrue(matchesAnswer(listOf(bill), bill))
        for (changed in listOf("I see a 50 dollar bill.", "$bill I see a 5 dollar bill.", "$bill Total: 20.", "I think I see a 20 dollar bill.")) {
            assertTrue(!matchesAnswer(listOf(changed), bill))
        }
        val uncertain = "נראה לי שאני רואה שטר של 5 דולר. כדאי לבדוק שוב."
        assertTrue(!matchesAnswer(listOf("אני רואה שטר של 5 דולר. כדאי לבדוק שוב."), uncertain))
    }

    /** Every picture in the shared test set must lead to the expected words, exactly as on the web. */
    @Test fun sharedTestSet() = runBlocking {
        val f = File(Rig.repo, "testdata/expected.json")
        if (!f.exists()) { assertTrue("testdata/expected.json is missing in CI", System.getenv("CI") == null); assumeTrue(false) }
        val all = JSONObject(f.readText()); val cases = all.getJSONArray("cases"); val today = all.optString("today").ifEmpty { null }; val bad = ArrayList<String>(); val log = StringBuilder()
        for (i in 0 until cases.length()) {
            val c = cases.getJSONObject(i); val frame = Rig.frame(File(Rig.repo, "testdata/" + c.getString("file")))
            for (lang in listOf("en", "he")) {
                val want = c.getJSONObject(lang); val target = c.optString("target").ifEmpty { null }
                val said = Rig.said(frame, c.getString("mode"), lang, target, c.optInt("ticks", 3), today); val low = said.joinToString(" ").lowercase()
                log.append("${c.getString("file")} | ${c.getString("mode")} | $lang | ${said.joinToString(" ¦ ")}\n")
                val exact = want.getString("exact")
                if (!matchesAnswer(said, exact)) bad.add("${c.getString("file")} [$lang] expected: $exact, got: ${said.joinToString(" ")}")
                fun words(k: String) = want.optJSONArray(k)?.let { a -> List(a.length()) { a.getString(it) } }.orEmpty()
                words("contains").filter { it.lowercase() !in low }.forEach { bad.add("${c.getString("file")} [$lang] should say \"$it\" but said: ${said.joinToString(" ¦ ")}") }
                words("never").filter { it.lowercase() in low }.forEach { bad.add("${c.getString("file")} [$lang] must not say \"$it\" but said: ${said.joinToString(" ¦ ")}") }
            }
        }
        File(Rig.repo, "android/app/build/reports").mkdirs(); File(Rig.repo, "android/app/build/reports/transcript.txt").writeText(log.toString()); println(log)
        assertTrue(bad.joinToString("\n"), bad.isEmpty())
    }

    @Test fun readsALetterInQuickJs() = runBlocking {
        val said = Rig.said(Rig.frame(File(Rig.repo, "testdata/images/letter-en.jpg")), "text", "en", looks = 2).joinToString(" ")
        assertTrue(said, "The book you asked for has arrived" in said)
    }

    @Test fun lightUsesTheLightSensor() = runBlocking {
        val out = ArrayList<JSONObject>(); val c = Core(Rig::text, Rig.models) { out.add(it) }
        c.language("en"); c.mode("light"); c.start(); repeat(3) { c.tick(1000L + 200 * it, plain(120), false, 0f) }; c.close()
        assertTrue(out.toString(), out.any { it.optString("text") == "Dark." } && out.any { it.getString("type") == "tone" })
    }

    @Test fun commandsAndLanguageSwitch() = runBlocking {
        val out = ArrayList<JSONObject>(); val c = Core(Rig::text, Rig.models) { out.add(it) }
        c.language("en"); c.start(); c.phrase("find the door"); c.phrase("read this"); c.drain(); c.language("he"); c.phrase("חפש כוס"); c.phrase("תקרא"); c.drain(); c.close()
        assertEquals(listOf("find:door", "mode:text", "find:cup", "mode:text"), out.filter { it.getString("type") == "command" }.map { it.getJSONObject("result").run { getString("type") + ":" + getString("value") } })
    }

    @Test fun modeChangeInterruptsALook() = runBlocking {
        val out = ArrayList<JSONObject>(); lateinit var c: Core; var once = true
        val frame = Rig.frame(File(Rig.repo, "testdata/images/letter-en.jpg"))
        c = Core(Rig::text, Rig.models) { out.add(it); if (it.getString("type") == "say" && once) { once = false; c.mode("color") } }
        c.language("en"); c.mode("text"); c.start(); c.tick(1000, frame, false, null); c.tick(2000, frame, false, null); c.close()
        val said = out.filter { it.getString("type") == "say" }; assertTrue(said.toString(), said.first().getString("mode") == "text" && said.count { it.getString("mode") == "text" } == 1)
    }

    @Test fun listsMatchTheSharedCore() {
        val j = Rig.text("core/labels.js").substringAfter("FINDABLE = [").substringBefore("]"); assertEquals(Regex("'(\\w+)'").findAll(j).map { it.groupValues[1] }.toList(), Assistant.THINGS)
        val m = Rig.text("core/engine.js").substringAfter("MODES = [").substringBefore("]"); assertEquals(Regex("'(\\w+)'").findAll(m).map { it.groupValues[1] }.toList(), Assistant.MODES)
        val en = Strings(Rig.text("core/i18n/en.json")); for (l in Assistant.LANGUAGES) { val s = Strings(Rig.text("core/i18n/$l.json"), en); Assistant.MODES.forEach { assertTrue(s.t("modes.$it") != "modes.$it"); assertTrue(s.t("modeStart.$it") != "modeStart.$it") }; Assistant.THINGS.forEach { assertTrue(s.thing(it).isNotBlank()) } }
    }
}
