require 'spec_helper'

describe UsersController do

  before(:each) do
    login_user
  end

  describe "GET 'show'" do

    context 'with Heritage notices' do
      before do
        allow(controller.helpers).to receive(:heritage_enabled?).and_return(true)
        allow(User).to receive(:find).and_call_original
        allow(User).to receive(:find).with(@user.id.to_s).and_return(@user)
        allow(@user).to receive(:check_for_level_up).and_return(false)
      end

      it 'counts a single completed quest' do
        allow(@user).to receive(:check_for_completed_quests).and_return([Quest.new])
        get :show, params: { id: @user.id }
        expect(flash[:notice]).to eq('You completed 1 quest.')
      end

      it 'keeps both notices when multiple quests complete the level' do
        allow(@user).to receive(:check_for_completed_quests).and_return([Quest.new, Quest.new])
        allow(@user).to receive(:check_for_level_up).and_return(true)
        get :show, params: { id: @user.id }
        expect(flash[:notice]).to eq("You completed 2 quests. You reached level #{@user.level}!")
      end
    end

    it "should be successful" do
      get :show, params: {id: @user.id}
      expect(response).to be_successful
    end

    it "should find the right user" do
      get :show, params: {id: @user.id}
      expect(assigns(:user)).to eq(@user)
    end

  end

  # ==============================================================================================
  # Updating reference score
  # ==============================================================================================
  describe "update_ref_grade" do

    context 'when logged in' do
      it "saves the updated reference score" do
        post :update_ref_grade, params: {score: 75}, format: :json
        expect(response.status).to eq(200)
        expect(@user.reload.ref_grade).to eq(75)
      end
    end

    context 'when logged out' do
      it "should redirect user" do
        sign_out @user
        post :update_ref_grade, params: {score: 75}, format: :json
        expect(response.status).to eq(401)
      end
    end

  end

  # ==============================================================================================
  # Updating accuracy score
  # ==============================================================================================
  describe "update_accuracy" do

    context 'when logged in' do
      it "saves the updated accuracy score" do
        post :update_accuracy, params: {score: 75}, format: :json
        expect(response.status).to eq(200)
        expect(@user.reload.accuracy).to eq(75)
      end
    end

    context 'when logged out' do
      it "should redirect user" do
        sign_out @user
        post :update_accuracy, params: {score: 75}, format: :json
        expect(response.status).to eq(401)
      end
    end

  end

end
