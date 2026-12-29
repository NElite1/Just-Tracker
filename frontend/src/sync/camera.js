import { SignalError } from './signal.js'

/** The back camera of a phone, or the only one a laptop has. */
export async function openCamera(signal) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new SignalError('The camera can’t be used here. Sync with a code, or open Just-Tracker from its web address.')
  }
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
    })
  } catch (error) {
    if (error.name === 'NotAllowedError') {
      throw new SignalError('The camera is blocked. Allow it for Just-Tracker in the settings of the browser or phone, then try again.')
    }
    if (error.name === 'NotFoundError') {
      throw new SignalError('This device has no camera. Use a code, or move your data file instead.')
    }
    throw new SignalError('The camera did not start. Close other apps that use it, then try again.')
  }
  // Closed while the browser was still asking.
  if (signal.aborted) stream.getTracks().forEach((track) => track.stop())
  return stream
}
