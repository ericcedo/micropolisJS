/* Phone layout support, added in Eric Cedo's fork (not part of upstream micropolisJS).
 *
 * The phone layout itself is CSS: the block at the end of css/style.css switches on under the same media query that
 * used to show the "too small" message. This module wires the few phone-only controls that CSS cannot:
 *  - a Pause button and Paused badge in the status bar, mirroring #pauseRequest (which moves into the City menu);
 *  - the City button that opens #miscButtons as a menu sheet;
 *  - the Done button that puts the current tool down (a phone has no Escape key);
 *  - two-line labels on the tool buttons (name, then price).
 *
 * This code is released under the GNU GPL v3, with some additional terms. See LICENSE and COPYING.
 */

import $ from "jquery";

var PHONE_QUERY = '(max-width: 590px), (max-height: 582px)';


var isPhone = function() {
  return window.matchMedia !== undefined && window.matchMedia(PHONE_QUERY).matches;
};


// "Road $10" becomes <b>Road</b> <span>$10</span>. On desktop the CSS keeps it on one line, unchanged.
var wrapToolLabels = function() {
  $('.toolButton').each(function() {
    var text = $(this).text().trim();
    var match = text.match(/^(.*?)\s+(\$\d+)$/);
    var name = match ? match[1] : text;

    $(this).empty().append($('<b></b>').text(name));
    if (match)
      $(this).append(' ').append($('<span></span>').text(match[2]));
  });
};


var syncPause = function() {
  var paused = $('#pauseRequest').text() === 'Play';
  $('#phonePause').text(paused ? 'Play' : 'Pause');
  $('#pausedBadge').toggleClass('hidden', !paused);
};


var initPhoneUI = function(inputStatus) {
  wrapToolLabels();

  $('#phonePause').on('click', function(e) {
    $('#pauseRequest').trigger('click');
    syncPause();
    e.preventDefault();
  });

  $('#pauseRequest').on('click', function() {
    // Runs after InputStatus has flipped the label
    window.setTimeout(syncPause, 0);
  });

  $('#cityMenuButton').on('click', function(e) {
    $('body').toggleClass('menuOpen');
    e.preventDefault();
  });

  $('#menuClose, #miscButtons .miscButton').on('click', function() {
    $('body').removeClass('menuOpen');
  });

  $('#toolDone').on('click', function(e) {
    inputStatus.clearTool();
    e.preventDefault();
  });
};


export { initPhoneUI, isPhone };
