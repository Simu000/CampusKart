const userRepository = require('../repositories/userRepository');
const listingRepository = require('../repositories/listingRepository');
const { toUserSummaryDto, toPublicProfileDto } = require('../dtos/userDto');
const { toListingDto } = require('../dtos/listingDto');
const { NotFoundError } = require('../middleware/errors');
const { createImageUpload, uploadImageBuffer } = require('../services/cloudinary');

const uploadProfilePhoto = createImageUpload('photo');

async function getMe(req, res, next) {
  try {
    const user = await userRepository.findById(req.userId);
    if (!user) return res.status(401).json({ success: false, message: 'User not found' });
    res.json({ success: true, data: toUserSummaryDto(user) });
  } catch (err) {
    next(err);
  }
}

async function updateMe(req, res, next) {
  // Wrap multer inside controller to handle both JSON and multipart
  uploadProfilePhoto(req, res, async (uploadErr) => {
    if (uploadErr) return next(uploadErr);
    try {
      const { fullName, department, course, studyYear } = req.body;

      let profileImageUrl = null;
      if (req.file) {
        const uploaded = await uploadImageBuffer(req.file.buffer, { subfolder: 'profiles' });
        profileImageUrl = uploaded.url;
      }

      const updated = await userRepository.updateProfile(req.userId, {
        fullName: fullName ? fullName.trim() : null,
        department: department ? department.trim() : null,
        course: course ? course.trim() : null,
        studyYear: studyYear ? studyYear.trim() : null,
        profileImageUrl,
      });

      if (!updated) throw new NotFoundError('User not found');

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: toUserSummaryDto(updated),
      });
    } catch (err) {
      next(err);
    }
  });
}

async function getPublicProfile(req, res, next) {
  try {
    const user = await userRepository.findById(req.params.id);
    if (!user || user.status === 'SUSPENDED') throw new NotFoundError('Student profile not found');

    const listingRows = await listingRepository.findBySeller(user.id);
    const activeRows = listingRows.filter(l => l.status === 'AVAILABLE');
    const activeListings = await Promise.all(activeRows.map(toListingDto));

    res.json({
      success: true,
      data: toPublicProfileDto(user, activeListings),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMe, updateMe, getPublicProfile };
