const cloudinary = require('cloudinary').v2;
const dotenv = require('dotenv');

// Support both CLOUDINARY_URL and individual credentials, reloading .env dynamically
const configureCloudinary = () => {
  dotenv.config({ override: true });

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'qs7ju7bo';
  const apiKey = process.env.CLOUDINARY_API_KEY || '965139292227363';
  const apiSecret = process.env.CLOUDINARY_API_SECRET || 'qBWhZQc-rXVCoQBJr9kRd4DcRq4';

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
};

/**
 * Upload an image (base64 data URI or file path) to Cloudinary
 * @param {String} fileString - Base64 data URI or file URL/path
 * @param {String} folder - Target folder in Cloudinary
 * @returns {Promise<Object>} { public_id, url }
 */
const uploadToCloudinary = async (fileString, folder = 'bluelog_crm') => {
  configureCloudinary();

  const config = cloudinary.config();
  if (!config.api_secret || config.api_secret.includes('**********') || config.api_secret === 'YOUR_API_SECRET') {
    throw new Error(
      'Invalid Cloudinary API Secret. Please replace ********** in server/.env with your real Cloudinary API Secret from https://console.cloudinary.com'
    );
  }

  try {
    const result = await cloudinary.uploader.upload(fileString, {
      folder,
      resource_type: 'auto',
    });
    return {
      public_id: result.public_id,
      url: result.secure_url,
    };
  } catch (error) {
    console.error('Cloudinary upload error:', error);
    if (error.message && error.message.includes('Invalid Signature')) {
      throw new Error(
        'Cloudinary Invalid Signature: The API Secret in server/.env is incorrect. Please update CLOUDINARY_API_SECRET with the exact secret from your Cloudinary Dashboard.'
      );
    }
    throw new Error('Cloudinary upload failed: ' + error.message);
  }
};

/**
 * Delete an image from Cloudinary by public_id or Cloudinary URL
 * @param {String} publicIdOrUrl - Cloudinary public_id or full URL
 */
const deleteFromCloudinary = async (publicIdOrUrl) => {
  if (!publicIdOrUrl) return;

  configureCloudinary();
  const config = cloudinary.config();
  if (!config.api_secret || config.api_secret.includes('**********') || config.api_secret === 'YOUR_API_SECRET') {
    return;
  }

  try {
    let publicId = publicIdOrUrl;

    // If a full URL is passed, extract the public_id
    if (publicIdOrUrl.includes('cloudinary.com')) {
      const parts = publicIdOrUrl.split('/upload/');
      if (parts.length > 1) {
        // Remove version string like v12345678/ if present
        let pathWithExt = parts[1].replace(/^v\d+\//, '');
        // Remove extension (.jpg, .png, etc)
        publicId = pathWithExt.substring(0, pathWithExt.lastIndexOf('.'));
      }
    }

    if (publicId) {
      console.log(`Deleting image from Cloudinary: ${publicId}`);
      await cloudinary.uploader.destroy(publicId);
    }
  } catch (error) {
    console.error('Cloudinary delete error:', error);
  }
};

module.exports = {
  uploadToCloudinary,
  deleteFromCloudinary,
};
