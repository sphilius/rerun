# R28: cuts Stage 4's painted skyline flat out of the cover's clean plate (public/assets/film/stage4-plate.webp, itself an
# edit of the owner's approved target) as a texture for the modelled flat: the flat's four corners are squared up, and
# what stood in front of it in the plate (the ON AIR box, a studio camera, the near end of the audience) is painted out.
# Usage: python -I scripts/stage4-flat.py public/assets/sets/stage4-flat.webp   (needs opencv-python-headless, pillow)
import sys, cv2, numpy as np
from PIL import Image
im = np.asarray(Image.open('public/assets/film/stage4-plate.webp').convert('RGB'))[:, :, ::-1].copy()
mask = np.zeros(im.shape[:2], np.uint8)
mask[92:158, 566:762] = 255
mask[300:474, 690:772] = 255
mask[330:474, 806:826] = 255
cv2.fillPoly(mask, [np.array([[262, 474], [262, 296], [312, 296], [404, 440], [404, 474]])], 255)
quad = np.float32([[267, 111], [821, 112], [823, 468], [266, 472]])
W, H = 1024, 616
M = cv2.getPerspectiveTransform(quad, np.float32([[0, 0], [W, 0], [W, H], [0, H]]))
flat = cv2.warpPerspective(im, M, (W, H), flags=cv2.INTER_CUBIC)
hole = cv2.warpPerspective(mask, M, (W, H), flags=cv2.INTER_NEAREST)
flat = cv2.inpaint(flat, hole, 9, cv2.INPAINT_NS)
soft = cv2.GaussianBlur(flat, (0, 0), 6)
k = (cv2.GaussianBlur(hole, (0, 0), 4).astype(np.float32) / 255)[..., None]
flat = (flat * (1 - k) + soft * k).astype(np.uint8)
Image.fromarray(flat[:, :, ::-1]).save(sys.argv[1], quality=84, method=6)
