/** 
 * Jeopardy Game Project
 * ---------------------
 * Using jQuery, Axios, and Lodash, this app creates a playable Jeopardy board.
 *
 * External Libraries Used:
 *  - jQuery: Simplifies DOM manipulation and event handling.
 *    (Loaded from https://code.jquery.com/jquery-3.6.0.min.js)
 *
 *  - Axios: Handles AJAX (Asynchronous JavaScript and XML) requests to APIs.
 *    (Loaded from https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js)
 *
 *  - Lodash: Utility library that includes methods for sampling random items.
 *    (Loaded from https://cdn.jsdelivr.net/npm/lodash/lodash.min.js)
 *
 * External Data Source:
 *  - Jeopardy API: https://projects.springboard.com/jeopardy/api
 *    Provides categories and clue data for this project.
 *    Endpoints used:
 *      1. /categories?count=[integer] → Returns a list of categories.
 *      2. /category?id=[integer] → Returns clues/questions for one category.
 *
 * Requirements Recap:
 *  - The board should show 6 categories across and 5 questions down.
 *  - Each cell starts as “?” → first click shows question → second click shows answer.
 *  - “Restart” button loads new random categories and clues.
 *  - Must use jQuery and AJAX (Axios).
 */

// ---------------------------------------------------------------------------
//  CONSTANTS AND GLOBAL VARIABLES
// ---------------------------------------------------------------------------

const API_BASE = "https://projects.springboard.com/jeopardy/api";
const NUM_CATEGORIES = 6; // number of columns
const NUM_QUESTIONS_PER_CAT = 5; // number of rows per category

// This will hold our fetched data structure:
// categories = [ { title: "sports", clues: [ {question, answer, showing}, ... ] }, ... ]
let categories = [];

// ---------------------------------------------------------------------------
//  STEP 1: BUILD BASE HTML STRUCTURE (dynamically if not in HTML file)
// ---------------------------------------------------------------------------

/**
 * ensureBaseDom()
 * ----------------
 * Checks if the base HTML elements exist.
 * If not, builds the game area dynamically so JS can control the board.
 */
function ensureBaseDom() {
  if ($("#app-root").length) return; // avoid duplicating the DOM

  const $root = $('<div id="app-root" class="app-root"></div>');
  const $title = $('<h1 class="app-title">Jeopardy!</h1>');
  const $controls = $(`
    <div class="controls" style="text-align:center;margin:12px 0;">
      <button id="start" class="start-btn">Start</button>
      <span id="spinner" style="display:none;margin-left:12px;">Loading...</span>
    </div>
  `);
  const $table = $(`
    <table id="jeopardy" class="board" style="margin:0 auto;border-collapse:collapse;">
      <thead></thead>
      <tbody></tbody>
    </table>
  `);

  $("body").append($root.append($title, $controls, $table));
}

// ---------------------------------------------------------------------------
//  STEP 2: FETCH CATEGORY DATA FROM THE API
// ---------------------------------------------------------------------------

/**
 * getCategoryIds()
 * ----------------
 * Calls the Jeopardy API to retrieve a list of available categories.
 * Example URL:
 *   GET https://projects.springboard.com/jeopardy/api/categories?count=100
 *
 * Then uses Lodash’s _.sampleSize() to pick 6 random IDs.
 */
async function getCategoryIds() {
  const res = await axios.get(`${API_BASE}/categories?count=100`);
  const ids = res.data.map(c => c.id);
  return _.sampleSize(ids, NUM_CATEGORIES);
}

/**
 * getCategory(catId)
 * ------------------
 * Given a category ID, fetches its clues (questions/answers).
 * Example URL:
 *   GET https://projects.springboard.com/jeopardy/api/category?id=21
 *
 * Cleans and normalizes the data, then samples 5 random clues.
 */
async function getCategory(catId) {
  const res = await axios.get(`${API_BASE}/category?id=${catId}`);
  const cat = res.data;

  // Filter out missing or malformed clues
  const cleanClues = cat.clues
    .filter(cl => cl && cl.question && cl.answer)
    .map(cl => ({ question: cl.question, answer: cl.answer, showing: null }));

  // Pick 5 random ones for the board
  const clues = _.sampleSize(cleanClues, NUM_QUESTIONS_PER_CAT);

  return { title: cat.title, clues };
}

// ---------------------------------------------------------------------------
//  STEP 3: BUILD THE GAME BOARD
// ---------------------------------------------------------------------------

/**
 * fillTable()
 * ------------
 * Creates the 6×5 Jeopardy board table dynamically.
 * Header row → category titles.
 * Each cell → “?” until clicked.
 */
async function fillTable() {
  const $thead = $("#jeopardy thead").empty();
  const $tbody = $("#jeopardy tbody").empty();

  // Create header row
  const $trHead = $("<tr></tr>");
  for (let c = 0; c < NUM_CATEGORIES; c++) {
    const title = categories[c].title.toUpperCase();
    $trHead.append(
      $(
        `<th style="border:2px solid #fff;padding:10px 6px;min-width:140px;background:#060ce9;color:#fff;font-family:Verdana, sans-serif;text-align:center;">${_.escape(
          title
        )}</th>`
      )
    );
  }
  $thead.append($trHead);

  // Create clue cells
  for (let r = 0; r < NUM_QUESTIONS_PER_CAT; r++) {
    const $tr = $("<tr></tr>");
    for (let c = 0; c < NUM_CATEGORIES; c++) {
      const $td = $(
        `<td class="clue" style="border:2px solid #fff;background:#115ff4;color:#fff;font-weight:bold;text-align:center;cursor:pointer;padding:18px 10px;">?</td>`
      );
      // Store indexes to access correct question later
      $td.data({ catIdx: c, clueIdx: r });
      $tr.append($td);
    }
    $tbody.append($tr);
  }
}

// ---------------------------------------------------------------------------
//  STEP 4: HANDLE CLICKS (Question → Answer cycle)
// ---------------------------------------------------------------------------

/**
 * handleClick()
 * --------------
 * Handles user interaction:
 *   - First click shows the question
 *   - Second click shows the answer
 *   - Third click does nothing
 */
function handleClick(evt) {
  const $cell = $(evt.currentTarget);
  const catIdx = $cell.data("catIdx");
  const clueIdx = $cell.data("clueIdx");
  const clue = categories[catIdx].clues[clueIdx];

  if (clue.showing === null) {
    clue.showing = "question";
    $cell.text(clue.question).css({ background: "#8d2ab5" });
  } else if (clue.showing === "question") {
    clue.showing = "answer";
    $cell.text(clue.answer).css({ background: "#28a200" });
  }
}

// ---------------------------------------------------------------------------
//  STEP 5: LOADING / RESTART STATES
// ---------------------------------------------------------------------------

function showLoadingView() {
  $("#spinner").show();
  $("#start").prop("disabled", true).text("Loading...");
  $("#jeopardy thead, #jeopardy tbody").empty();
}

function hideLoadingView() {
  $("#spinner").hide();
  $("#start").prop("disabled", false).text("Restart");
}

/**
 * setupAndStart()
 * ----------------
 * Orchestrates the entire process:
 *   1. Show loading spinner
 *   2. Fetch random category IDs
 *   3. Fetch each category’s clues
 *   4. Build the table
 *   5. Hide loading spinner
 */
async function setupAndStart() {
  showLoadingView();
  try {
    const ids = await getCategoryIds();               // Step 1: get 100, pick 6
    const catObjs = await Promise.all(ids.map(getCategory)); // Step 2: load each category
    categories = catObjs;                             // store globally
    await fillTable();                                // Step 3: draw board
  } catch (err) {
    console.error("Error setting up game:", err);
    alert("Sorry — the Jeopardy API is unavailable right now. Try again.");
  } finally {
    hideLoadingView();
  }
}

// ---------------------------------------------------------------------------
//  STEP 6: INITIALIZE GAME ON PAGE LOAD
// ---------------------------------------------------------------------------

/**
 * When the page loads:
 *  - Build DOM (if not already present)
 *  - Listen for “Start”/“Restart” button clicks
 *  - Listen for clue cell clicks
 */
$(async function () {
  ensureBaseDom();
  $(document).on("click", "#start", setupAndStart);
  $(document).on("click", "td.clue", handleClick);
});