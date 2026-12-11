/* micropolisJS. Adapted by Graeme McCutcheon from Micropolis.
 *
 * This code is released under the GNU GPL v3, with some additional terms.
 * Please see the files LICENSE and COPYING for details. Alternatively,
 * consult http://micropolisjs.graememcc.co.uk/LICENSE and
 * http://micropolisjs.graememcc.co.uk/COPYING
 *
 * The name/term "MICROPOLIS" is a registered trademark of Micropolis (https://www.micropolis.com) GmbH
 * (Micropolis Corporation, the "licensor") and is licensed here to the authors/publishers of the "Micropolis"
 * city simulation game and its source code (the project or "licensee(s)") as a courtesy of the owner.
 *
 */

import $ from "jquery";

import { EventEmitter } from './eventEmitter.js';
import { GameCanvas } from './gameCanvas.js';
import { GameTools } from './gameTools.js';
import * as Messages from './messages.ts';
import { MiscUtils } from './miscUtils.js';
import { isPhone } from './phoneUI.js';

var InputStatus = EventEmitter(function(map, tileWidth) {
  this.gameTools = new GameTools(map);

  this.gameTools.addEventListener(Messages.QUERY_WINDOW_NEEDED, MiscUtils.reflectEvent.bind(this, Messages.QUERY_WINDOW_NEEDED));

  this.canvasID = MiscUtils.normaliseDOMid(canvasID);

  this._tileWidth = tileWidth;

  // Keyboard Movement
  this.up = false;
  this.down = false;
  this.left = false;
  this.right = false;
  this.escape = false;

  // Mouse movement
  this.mouseX = -1;
  this.mouseY = -1;

  // Mouse drags
  this._dragging = false;
  this._lastdragX = -1;
  this._lastdragY = -1;

  // Tool buttons
  this.toolName = null;
  this.currentTool = null;
  this.toolWidth = 0;
  this.toolColour = '';

  // Add the listeners
  $(document).keydown(keyDownHandler.bind(this));
  $(document).keyup(keyUpHandler.bind(this));

  this.getRelativeCoordinates = getRelativeCoordinates.bind(this);
  $(this.canvasID).on('mouseenter', mouseEnterHandler.bind(this));
  $(this.canvasID).on('mouseleave', mouseLeaveHandler.bind(this));

  this.mouseDownHandler = mouseDownHandler.bind(this);
  this.mouseMoveHandler = mouseMoveHandler.bind(this);
  this.mouseUpHandler = mouseUpHandler.bind(this);
  this.canvasClickHandler = canvasClickHandler.bind(this);

  this._addTouchListeners();

  $('.toolButton').click(toolButtonHandler.bind(this));
  $('#budgetRequest').click(budgetHandler.bind(this));
  $('#evalRequest').click(evalHandler.bind(this));
  $('#disasterRequest').click(disasterHandler.bind(this));
  $('#pauseRequest').click(this.speedChangeHandler.bind(this));
  $('#screenshotRequest').click(screenshotHandler.bind(this));
  $('#settingsRequest').click(settingsHandler.bind(this));
  $('#saveRequest').click(saveHandler.bind(this));
  $('#debugRequest').click(debugHandler.bind(this));
});


var canvasID = '#' + GameCanvas.DEFAULT_ID;
var toolOutputID = '#toolOutput';


var keyDownHandler = function(e) {
  var handled = false;

  switch (e.keyCode) {
    case 38:
    case 87:
      this.up = true;
      handled = true;
      break;

    case 40:
    case 83:
      this.down = true;
      handled = true;
      break;

    case 39:
    case 68:
      this.right = true;
      handled = true;
      break;

    case 37:
    case 65:
      this.left = true;
      handled = true;
      break;

    case 27:
      this.escape = true;
      handled = true;
  }

  if (handled)
    e.preventDefault();
};


var keyUpHandler = function(e) {
  switch (e.keyCode) {
    case 38:
    case 87:
      this.up = false;
      break;

    case 40:
    case 83:
      this.down = false;
      break;

    case 39:
    case 68:
      this.right = false;
      break;

    case 37:
    case 65:
      this.left = false;
      break;

    case 27:
      this.escape = false;
  }
};


var getRelativeCoordinates = function(e) {
  var cRect = document.querySelector(this.canvasID).getBoundingClientRect();
  return {x: e.clientX - cRect.left, y: e.clientY - cRect.top};
};


var mouseEnterHandler = function(e) {
  if (this.currentTool === null)
    return;

  $(this.canvasID).on('mousemove', this.mouseMoveHandler);

  if (this.currentTool.isDraggable)
    $(this.canvasID).on('mousedown', this.mouseDownHandler);
  else
    $(this.canvasID).on('click', this.canvasClickHandler);
};


var mouseDownHandler = function(e) {
  if (e.which !== 1 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey)
    return;

  var coords = this.getRelativeCoordinates(e);
  this.mouseX = coords.x;
  this.mouseY = coords.y;

  this._dragging = true;
  this._emitEvent(Messages.TOOL_CLICKED, {x: this.mouseX, y: this.mouseY});

  this._lastDragX = Math.floor(this.mouseX / this._tileWidth);
  this._lastDragY = Math.floor(this.mouseY / this._tileWidth);

  $(this.canvasID).on('mouseup', this.mouseUpHandler);
  e.preventDefault();
};


var mouseUpHandler = function(e) {
  this._dragging = false;
  this._lastDragX = -1;
  this._lastDragY = -1;
  $(this.canvasID).off('mouseup');
  e.preventDefault();
};


var mouseLeaveHandler = function(e) {
  $(this.canvasID).off('mousedown');
  $(this.canvasID).off('mousemove');
  $(this.canvasID).off('mouseup');

  // Watch out: we might have been mid-drag
  if (this._dragging) {
    this._dragging = false;
    this._lastDragX = -1;
    this._lastDragY = -1;
  }

  $(this.canvasID).off('click');

  this.mouseX = -1;
  this.mouseY = -1;
};


var mouseMoveHandler = function(e) {
  var coords = this.getRelativeCoordinates(e);
  this.mouseX = coords.x;
  this.mouseY = coords.y;

  if (this._dragging) {
    // XXX Work up how to patch up the path for fast mouse moves. My first attempt was too slow, and ended up missing
    // mouseUp events
    var x = Math.floor(this.mouseX / this._tileWidth);
    var y = Math.floor(this.mouseY / this._tileWidth);

    var lastX = this._lastDragX;
    var lastY = this._lastDragY;
    if (x !== lastX || y !== lastY) {
      this._emitEvent(Messages.TOOL_CLICKED, {x: this.mouseX, y: this.mouseY});
      this._lastDragX = x;
      this._lastDragY = y;
    }
  }
};


var canvasClickHandler = function(e) {
  if (e.which !== 1 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || this.mouseX === -1 ||
     this._mouseY === -1 || this._dragging)
    return;

  this._emitEvent(Messages.TOOL_CLICKED, {x: this.mouseX, y: this.mouseY});
  e.preventDefault();
};


var toolButtonHandler = function(e) {
  // Remove highlight from last tool button
  $('.selected').each(function() {
    $(this).removeClass('selected');
    $(this).addClass('unselected');
    $(this).attr('aria-pressed', 'false');
  });

  // Add highlight. Use currentTarget: the label inside the button may be what was actually clicked.
  var button = e.currentTarget;
  $(button).removeClass('unselected');
  $(button).addClass('selected');
  $(button).attr('aria-pressed', 'true');

  this.toolName = $(button).attr('data-tool');
  this.toolWidth = $(button).attr('data-size');
  this.currentTool = this.gameTools[this.toolName];
  this.toolColour = $(button).attr('data-colour');
  this.setToolMessage(null);

  if (this.toolName !== 'query') {
    $(this.canvasID).removeClass('helpPointer');
    $(this.canvasID).addClass('pointer');
  } else {
    $(this.canvasID).removeClass('pointer');
    $(this.canvasID).addClass('helpPointer');
  }

  e.preventDefault();
};


InputStatus.prototype.speedChangeHandler = function(e) {
  var requestedSpeed = $('#pauseRequest').text();
  var newRequest = requestedSpeed === 'Pause' ? 'Play' : 'Pause';
  $('#pauseRequest').text(newRequest);
  this._emitEvent(Messages.SPEED_CHANGE, requestedSpeed);
};


InputStatus.prototype.clearTool = function() {
  if (this.toolName === 'query') {
    $(this.canvasID).removeClass('helpPointer');
    $(this.canvasID).addClass('pointer');
  }

  this.currentTool = null;
  this.toolName = null;
  this.toolWidth = 0;
  this.toolColour = '';
  $('.toolButton.selected').removeClass('selected').addClass('unselected').attr('aria-pressed', 'false');
  this.setToolMessage(null);
};


// The tool line (#toolOutput), first match wins:
//   1. a tool result message, such as "Insufficient funds to build that" (shown in amber on a phone);
//   2. on a phone with a tool picked: the tool's name and price, then how to use it;
//   3. otherwise "Tools", as upstream always showed.
// The message stays until the next tool result, a new tool, or putting the tool down.
InputStatus.prototype.setToolMessage = function(message) {
  var picked = this.currentTool !== null && this.currentTool !== undefined;
  $('#toolDone').toggleClass('hidden', !picked);

  if (message) {
    $('#toolInfo').addClass('warn');
    $(toolOutputID).text(message);
    return;
  }

  $('#toolInfo').removeClass('warn');
  $(toolOutputID).text(this._toolHint(picked));
};


InputStatus.prototype._toolHint = function(picked) {
  if (!picked || !isPhone())
    return 'Tools';

  if (this.toolName === 'query')
    return 'Tap a tile to inspect.';

  var label = $('.toolButton[data-tool="' + this.toolName + '"]').text().replace(/\s+/g, ' ').trim();
  return label + '. ' + (this.currentTool.isDraggable ? 'Drag to build.' : 'Tap to place.');
};


// Touch controls (added in Eric Cedo's fork; not part of upstream micropolisJS).
//
// One finger with a tool selected uses the tool: a tap places it, and a drag paints the draggable tools (road, rail and
// wire), exactly as a mouse drag does. One finger with no tool selected, or two fingers at any time,
// scrolls the map. Scrolling is accumulated in tiles in panX/panY, which Game.handleInput consumes each tick.
var TAP_SLOP = 10;

var touchCentre = function(touches) {
  var x = 0, y = 0;
  for (var i = 0; i < touches.length; i++) {
    x += touches[i].clientX;
    y += touches[i].clientY;
  }
  return {clientX: x / touches.length, clientY: y / touches.length};
};


var isCanvasTouch = function(e) {
  return e.target && e.target.id === this.canvasID.replace(/^#/, '');
};


var resetTouch = function() {
  this._touchMode = null;
  this._dragging = false;
  this._lastDragX = -1;
  this._lastDragY = -1;
  this.mouseX = -1;
  this.mouseY = -1;
};


var touchStartHandler = function(e) {
  if (!isCanvasTouch.call(this, e))
    return;

  e.preventDefault();

  var centre = touchCentre(e.touches);
  this._touchStart = centre;
  this._panRemainderX = 0;
  this._panRemainderY = 0;
  this._lastPan = centre;

  if (e.touches.length > 1 || this.currentTool === null) {
    // A second finger cancels any stroke in progress and switches to scrolling
    this._touchMode = 'pan';
    this._dragging = false;
    this.mouseX = -1;
    this.mouseY = -1;
    return;
  }

  var coords = this.getRelativeCoordinates(e.touches[0]);
  this.mouseX = coords.x;
  this.mouseY = coords.y;

  if (this.currentTool.isDraggable) {
    this._touchMode = 'paint';
    this._dragging = true;
    this._emitEvent(Messages.TOOL_CLICKED, {x: this.mouseX, y: this.mouseY});
    this._lastDragX = Math.floor(this.mouseX / this._tileWidth);
    this._lastDragY = Math.floor(this.mouseY / this._tileWidth);
  } else {
    this._touchMode = 'tap';
  }
};


var touchMoveHandler = function(e) {
  if (this._touchMode === null || !isCanvasTouch.call(this, e))
    return;

  e.preventDefault();

  if (this._touchMode === 'pan') {
    var centre = touchCentre(e.touches);
    // Dragging the map left reveals what is to the east, so the view moves opposite to the finger
    this._panRemainderX += this._lastPan.clientX - centre.clientX;
    this._panRemainderY += this._lastPan.clientY - centre.clientY;
    this._lastPan = centre;

    var tilesX = Math.trunc(this._panRemainderX / this._tileWidth);
    var tilesY = Math.trunc(this._panRemainderY / this._tileWidth);
    this.panX += tilesX;
    this.panY += tilesY;
    this._panRemainderX -= tilesX * this._tileWidth;
    this._panRemainderY -= tilesY * this._tileWidth;
    return;
  }

  var coords = this.getRelativeCoordinates(e.touches[0]);
  this.mouseX = coords.x;
  this.mouseY = coords.y;

  if (this._touchMode === 'paint') {
    var x = Math.floor(this.mouseX / this._tileWidth);
    var y = Math.floor(this.mouseY / this._tileWidth);
    if (x !== this._lastDragX || y !== this._lastDragY) {
      this._emitEvent(Messages.TOOL_CLICKED, {x: this.mouseX, y: this.mouseY});
      this._lastDragX = x;
      this._lastDragY = y;
    }
  }
};


var touchEndHandler = function(e) {
  if (this._touchMode === null)
    return;

  e.preventDefault();

  if (this._touchMode === 'tap' && e.changedTouches.length > 0) {
    var end = e.changedTouches[0];
    var moved = Math.abs(end.clientX - this._touchStart.clientX) + Math.abs(end.clientY - this._touchStart.clientY);
    if (moved <= TAP_SLOP) {
      var coords = this.getRelativeCoordinates(end);
      this._emitEvent(Messages.TOOL_CLICKED, {x: coords.x, y: coords.y});
    }
  }

  // Lifting one of two fingers keeps scrolling with the one that remains
  if (this._touchMode === 'pan' && e.touches.length > 0) {
    this._lastPan = touchCentre(e.touches);
    return;
  }

  resetTouch.call(this);
};


InputStatus.prototype._addTouchListeners = function() {
  this._touchMode = null;
  this.panX = 0;
  this.panY = 0;

  var opts = {passive: false};
  document.addEventListener('touchstart', touchStartHandler.bind(this), opts);
  document.addEventListener('touchmove', touchMoveHandler.bind(this), opts);
  document.addEventListener('touchend', touchEndHandler.bind(this), opts);
  document.addEventListener('touchcancel', resetTouch.bind(this), opts);
};


var makeHandler = function(message) {
  var m = Messages[message];

  return function(e) {
    this._emitEvent(m);
  };
};


var budgetHandler = makeHandler('BUDGET_REQUESTED');
var debugHandler = makeHandler('DEBUG_WINDOW_REQUESTED');
var disasterHandler = makeHandler('DISASTER_REQUESTED');
var evalHandler = makeHandler('EVAL_REQUESTED');
var screenshotHandler = makeHandler('SCREENSHOT_WINDOW_REQUESTED');
var settingsHandler = makeHandler('SETTINGS_WINDOW_REQUESTED');
var saveHandler = makeHandler('SAVE_REQUESTED');


export { InputStatus };
