import { compareLines } from '../utils/diffHelper.js'

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: compareLines(data.a, data.b) })
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
