"use strict";

const requestButton = document.getElementById("request-camera");
const resetButton = document.getElementById("reset-camera");
const statusBox = document.getElementById("permission-status");

function showStatus(message, state) {
  statusBox.textContent = message;
  statusBox.dataset.state = state || "info";
}

requestButton.addEventListener("click", async () => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showStatus(
      "Camera permissions are unavailable in this browser context. Use a supported browser and open this lab through localhost.",
      "error"
    );
    return;
  }

  requestButton.disabled = true;
  showStatus("Waiting for your browser's permission decision…", "info");

  let stream;
  try {
    // This call is made only after the user explicitly clicks the button.
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });

    // Do not display, inspect, record, or transmit media. Stop immediately.
    stream.getTracks().forEach((track) => track.stop());
    showStatus(
      "Permission was granted. The camera tracks were stopped immediately. No video was displayed, captured, recorded, or sent anywhere.",
      "success"
    );
  } catch (error) {
    if (error && error.name === "NotAllowedError") {
      showStatus("Permission was denied or blocked. The page cannot use the camera. This is a valid privacy-protective choice.", "warning");
    } else if (error && error.name === "NotFoundError") {
      showStatus("No available camera was found on this device.", "warning");
    } else if (error && error.name === "NotReadableError") {
      showStatus("The camera may be in use by another application or unavailable to the browser.", "warning");
    } else {
      showStatus("The browser could not complete the permission request. Check browser settings and try again.", "error");
    }
  } finally {
    if (stream) {
      stream.getTracks().forEach((track) => {
        if (track.readyState === "live") track.stop();
      });
    }
    requestButton.disabled = false;
  }
});

resetButton.addEventListener("click", () => {
  showStatus("Waiting for your action. No camera request has been made.", "info");
});
