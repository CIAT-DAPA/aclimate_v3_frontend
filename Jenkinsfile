def remote = [:]

pipeline {

    agent any

    environment {
        user = credentials('lamaar_user')
        host = credentials('lamaar_host')
        name = credentials('lamaar_host')
        ssh_key = credentials('lamaar_key')
    }

    stages {
        stage('Ssh to connect Lamaar server') {
            steps {
                script {
                    // Set up remote SSH connection parameters
                    remote.allowAnyHosts = true
                    remote.identityFile = ssh_key
                    remote.user = user
                    remote.name = name
                    remote.host = host

                }
            }
        }
        stage('Update Code') {
            steps {
                script {
                    try {
                        sshCommand remote: remote, command: """
                            cd /var/www/docs/aclimate_v3_frontend_zm
                            git checkout aclimate_zambia
                            git pull origin aclimate_zambia
                        """
                    } catch (Exception e) {
                        echo "Git Pull Error: ${e.message}"
                        error("Failed to update code: ${e.message}")
                    }
                }
            }
        }
        stage('Download latest release') {
            steps {
                script {
                    sshCommand remote: remote, command: """
                        cd /var/www/docs/aclimate_v3_frontend_zm/src
                        source /home/lamardeployer/.miniforge3/etc/profile.d/conda.sh
                        conda activate bulletin-frontend
                        npm install
                        npm run build
                        cd /var/www/docs/aclimate_v3_frontend_zm
                        sudo systemctl stop aclimate_zambia.service
                        sudo systemctl start aclimate_zambia.service
                    """
                }
            }
        }
    }

    post {
        failure {
            script {
                echo 'fail :c'
            }
        }

        success {
            script {
                echo 'everything went very well!!'
            }
        }
    }

}
