//Used for file uploads.
import multer from "multer";

const upload = multer({storage: multer.diskStorage({})})

export default upload