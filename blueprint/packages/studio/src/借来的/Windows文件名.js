/** Windows 设备名即使带扩展名也不能作为文件名。 */
export function Windows保留文件名(name) {
  const stem = name.split('.', 1)[0].trimEnd()
  return /[. ]$/.test(name) || /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])$/i.test(stem)
}
