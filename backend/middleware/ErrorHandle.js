const errorHandling = (err, req, res, next) => {
  console.error(err.stack);

  let statusCode = err.statusCode || 500;
  let error_message = err.message || 'Server Error';

  //File upload errors (from multer)
  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    error_message = `The file is too large. Maximum size is ${err.field === 'badgeImages' ? '5MB' : '10MB'}.`;

  } else if (err.message === 'Only PDF is allowed') {
    statusCode = 400;
    error_message = 'Only PDF is allowed';
    
  }

  //Do not show internal error details to users
  if (statusCode === 500 && process.env.NODE_ENV === 'production') {
    error_message = 'Something went wrong. Please try again later.';
  }

  res.status(statusCode).json({
    success: false,
    message: error_message,
    statusCode
  });

};

export default errorHandling;