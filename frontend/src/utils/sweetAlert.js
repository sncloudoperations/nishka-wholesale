import Swal from 'sweetalert2';

// Helper to get the correct target for SweetAlert (especially in fullscreen)
const getSwalTarget = () => {
    return document.fullscreenElement || 
           document.webkitFullscreenElement || 
           document.mozFullScreenElement || 
           document.msFullscreenElement || 
           'body';
};

export const showDeleteConfirm = async (title = 'Are you sure?', text = "You won't be able to revert this!") => {
    return Swal.fire({
        title,
        text,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes, delete it!',
        cancelButtonText: 'Cancel',
        target: getSwalTarget(),
        customClass: {
            confirmButton: 'btn btn-danger',
            cancelButton: 'btn btn-secondary mr-2'
        },
        buttonsStyling: false,
        reverseButtons: true
    });
};

export const showConfirm = async (title, text, confirmButtonText = 'Yes, do it!', icon = 'question') => {
    return Swal.fire({
        title,
        text,
        icon,
        showCancelButton: true,
        confirmButtonText,
        cancelButtonText: 'Cancel',
        target: getSwalTarget(),
        customClass: {
            confirmButton: 'btn btn-primary',
            cancelButton: 'btn btn-secondary mr-2'
        },
        buttonsStyling: false,
        reverseButtons: true
    });
};

export const showSuccess = (title = 'Success!', text = 'Operation completed successfully.') => {
    return Swal.fire({
        title,
        text,
        icon: 'success',
        target: getSwalTarget(),
        customClass: {
            confirmButton: 'btn btn-primary'
        },
        buttonsStyling: false
    });
};

export const showError = (title = 'Error!', text = 'Something went wrong.') => {
    return Swal.fire({
        title,
        text,
        icon: 'error',
        target: getSwalTarget(),
        customClass: {
            confirmButton: 'btn btn-primary'
        },
        buttonsStyling: false
    });
};

