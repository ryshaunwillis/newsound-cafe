require('dotenv').config();
const mongoose = require('mongoose');
const MenuItem = require('./models/MenuItem');
const menuData = require('./menuData.json'); // we’ll create this next

mongoose.connect('mongodb://127.0.0.1:27017/newsound')
  .then(async () => {
    console.log('Connected to MongoDB');

    await MenuItem.deleteMany();
    await MenuItem.insertMany(menuData);

    console.log('Menu seeded successfully');
    process.exit();
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });